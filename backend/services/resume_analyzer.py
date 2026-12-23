import re
from collections import Counter
import spacy
from sentence_transformers import SentenceTransformer
from typing import Dict, List, Optional
from backend.models.schemas import IssueDetail
from backend.services.groq_parser import parse_resume, parse_job_description
from backend.services.jd_matcher import compare_resume_with_jd
from backend.services.feedback_engine import analyze_issues, generate_issues_summary
from backend.services.ats_scorer import calculate_overall_score, validate_skills_with_projects


_UNVALIDATED_SKILL_CATEGORIES = {
    'Languages': (
        'python', 'java', 'javascript', 'typescript', 'c++', 'c#', 'go',
        'rust', 'ruby', 'php', 'sql', 'bash', 'kotlin', 'swift',
    ),
    'Frameworks & Web': (
        'react', 'angular', 'vue', 'next.js', 'node.js', 'express', 'fastapi',
        'flask', 'django', 'spring', 'bootstrap', 'html', 'css', 'tailwind',
        'asp.net',
    ),
    'AI / ML': (
        'machine learning', 'deep learning', 'pytorch', 'tensorflow', 'keras',
        'scikit', 'nlp', 'computer vision', 'llm', 'generative ai', 'transformer',
        'bert',
    ),
    'Databases & Cloud': (
        'postgres', 'mysql', 'mongodb', 'redis', 'oracle', 'sqlite', 'aws',
        'azure', 'gcp', 'google cloud', 'cloud',
    ),
    'Tools': (
        'git', 'github', 'docker', 'kubernetes', 'jenkins', 'jira', 'postman',
        'linux', 'terraform', 'figma', 'excel', 'power bi', 'tableau',
    ),
}


def _categorize_unvalidated_skills(skills: List[str]) -> Dict[str, List[str]]:
    categorized = {category: [] for category in _UNVALIDATED_SKILL_CATEGORIES}
    categorized['Other'] = []

    for skill in skills:
        normalized = str(skill).strip().lower()
        category = next(
            (
                name for name, terms in _UNVALIDATED_SKILL_CATEGORIES.items()
                if any(
                    re.search(r'(?<!\w)' + re.escape(term) + r'(?!\w)', normalized)
                    for term in terms
                )
            ),
            'Other',
        )
        categorized[category].append(str(skill))

    return {category: values for category, values in categorized.items() if values}


def _build_resume_metrics(resume_text: str, keywords: List[str], action_verbs: List[str]) -> Dict:
    word_count = len(re.findall(r"\b[\w+#.-]+\b", resume_text))
    bullet_lines = [
        line.strip()
        for line in resume_text.splitlines()
        if re.match(r'^\s*(?:[•●▪◦*-]|\d+[.)])\s+', line)
    ]
    quantified_bullets = sum(
        bool(re.search(r'(?:\d+(?:[,.]\d+)?%?|\$\s?\d+)', line))
        for line in bullet_lines
    )

    term_counts = Counter()
    term_kinds = {}
    for kind, terms in (('Keyword', keywords), ('Action verb', action_verbs)):
        for term in terms:
            clean_term = str(term).strip()
            if not clean_term:
                continue
            occurrences = len(re.findall(re.escape(clean_term), resume_text, re.IGNORECASE))
            if occurrences:
                term_counts[clean_term] += occurrences
                term_kinds[clean_term] = kind

    top_terms = [
        {'term': term, 'count': count, 'kind': term_kinds[term]}
        for term, count in term_counts.most_common(5)
    ]
    return {
        'word_count': word_count,
        'bullet_count': len(bullet_lines),
        'quantified_bullets': quantified_bullets,
        'top_terms': top_terms,
    }


def _build_section_health(parsed_resume: Dict) -> Dict[str, bool]:
    return {
        'Contact Info': bool(parsed_resume.get('email') or parsed_resume.get('phone')),
        'Summary': bool((parsed_resume.get('professional_summary') or '').strip()),
        'Education': bool(parsed_resume.get('education')),
        'Experience': bool(parsed_resume.get('experience')),
        'Projects': bool(parsed_resume.get('projects')),
        'Skills': bool(parsed_resume.get('skills')),
    }


def _find_raw_skill_evidence(skill: str, resume_text: str) -> List[Dict[str, str]]:
    section_aliases = {
        'contact': 'Contact Info',
        'contact info': 'Contact Info',
        'summary': 'Summary',
        'professional summary': 'Summary',
        'profile': 'Summary',
        'education': 'Education',
        'experience': 'Experience',
        'work experience': 'Experience',
        'employment': 'Experience',
        'projects': 'Projects',
        'project': 'Projects',
        'skills': 'Skills',
        'technical skills': 'Skills',
    }
    active_section = ''
    matches = []
    for raw_line in resume_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        heading = re.sub(r'[^a-z ]', ' ', line.lower()).strip()
        heading = re.sub(r'\s+', ' ', heading)
        if heading in section_aliases:
            active_section = section_aliases[heading]
            continue
        if active_section not in ('Experience', 'Projects'):
            continue
        if skill.lower() in line.lower():
            matches.append({
                'source': f'{active_section} section',
                'snippet': line[:240],
            })
            if len(matches) == 3:
                break
    return matches


def _bullet_template(bullet: str) -> str:
    clean_bullet = re.sub(r'^\s*(?:[•●▪◦*-]|\d+[.)])\s*', '', bullet).strip()
    weak_opener = re.compile(
        r'^(?:worked on|helped with|assisted with|responsible for|involved in)\b',
        re.IGNORECASE,
    )
    if weak_opener.match(clean_bullet):
        clean_bullet = weak_opener.sub('Contributed to', clean_bullet, count=1)
    elif not re.match(
        r'^(?:built|created|designed|developed|implemented|improved|led|managed|'
        r'optimized|reduced|increased|automated|delivered|launched|analyzed|'
        r'contributed)\b',
        clean_bullet,
        re.IGNORECASE,
    ):
        clean_bullet = f'Contributed to {clean_bullet[0].lower() + clean_bullet[1:]}'
    if not re.search(r'(?:\d+(?:[,.]\d+)?%?|\$\s?\d+)', clean_bullet):
        clean_bullet += ' [add a verified metric or outcome]'
    return f'• {clean_bullet}'


def _attach_bullet_examples(detailed_feedback: List[IssueDetail], resume_text: str) -> None:
    candidates = [
        re.sub(r'^\s*(?:[•●▪◦*-]|\d+[.)])\s*', '', line).strip()
        for line in resume_text.splitlines()
        if re.match(r'^\s*(?:[•●▪◦*-]|\d+[.)])\s+\S', line)
    ]
    if not candidates:
        return
    for issue in detailed_feedback:
        if issue.issue_title not in (
            'Bullet Points Lack Strong Action Verbs',
            'No Quantifiable Achievements Found',
        ):
            continue
        issue.before_bullet = f'• {candidates[0]}'
        issue.after_bullet = _bullet_template(candidates[0])


def _build_strength_details(
    scores: Dict,
    parsed_resume: Dict,
    metrics: Dict,
    section_health: Dict[str, bool],
    skill_validation: Dict,
) -> List[Dict[str, str]]:
    details = []

    def add(title: str, description: str) -> None:
        if len(details) < 5 and not any(item['title'] == title for item in details):
            details.append({'title': title, 'description': description})

    formatting = float(scores.get('formatting_score', 0))
    content = float(scores.get('content_score', 0))
    keywords = float(scores.get('keywords_score', 0))
    if formatting >= 20:
        add('Perfect Layout & Formatting', 'Earned 20/20 points for formatting and layout.')
    elif formatting > 0:
        add('Solid Resume Structure', f'Earned {formatting:.0f}/20 points for formatting and layout.')
    if content >= 20:
        add('Strong Content Quality', f'Earned {content:.0f}/25 points for content quality.')
    elif content > 0:
        add('Content Quality Points', f'Earned {content:.0f}/25 points for content quality.')
    if keywords >= 18:
        add('Strong Keyword Coverage', f'Earned {keywords:.0f}/25 points for keywords and skills.')
    elif keywords > 0:
        add('Relevant Skills Detected', f'Earned {keywords:.0f}/25 points for keywords and skills.')

    contacts = [
        label for key, label in (('email', 'email'), ('phone', 'phone'))
        if parsed_resume.get(key)
    ]
    if contacts:
        add('Contact Details Detected', f'Found {", ".join(contacts)} in the resume.')

    action_verb_count = len(parsed_resume.get('action_verbs') or [])
    if action_verb_count:
        add('Action Verbs Identified', f'Detected {action_verb_count} action verbs in the resume.')
    if metrics.get('quantified_bullets'):
        add(
            'Measurable Achievements',
            f'Found {metrics["quantified_bullets"]} bullet(s) containing a number or metric.',
        )

    validated_count = len(skill_validation.get('validated_skills', []))
    if validated_count:
        add(
            'Skills Backed by Experience',
            f'Found supporting project or experience evidence for {validated_count} listed skill(s).',
        )

    detected_sections = sum(section_health.values())
    if detected_sections:
        add(
            'Resume Sections Parsed',
            f'Detected {detected_sections} of {len(section_health)} standard resume sections.',
        )
    if not details:
        add('Resume Text Parsed', f'Extracted {metrics.get("word_count", 0)} words for ATS analysis.')
    return details[:5]


def analyze_full_resume(
    resume_text: str,
    nlp: spacy.Language,
    embedder: SentenceTransformer,
    job_description: Optional[str] = None,
) -> Dict:
    import logging
    logger = logging.getLogger('ats_resume_scorer')
    parsed_resume = parse_resume(resume_text)
    logger.info(f"Groq parsed summary: {parsed_resume.get('professional_summary', '')[:100]!r}")
    logger.info(f"Groq parsed skills count: {len(parsed_resume.get('skills', []))}")
    logger.info(f"Groq parsed experience count: {len(parsed_resume.get('experience', []))}")

    skills          = parsed_resume.get('skills', [])
    projects        = parsed_resume.get('projects', [])
    keywords        = parsed_resume.get('keywords', [])
    action_verbs    = parsed_resume.get('action_verbs', [])
    metrics = _build_resume_metrics(resume_text, keywords, action_verbs)
    section_health = _build_section_health(parsed_resume)

    experience_months = sum(
        int(e.get('duration_months', 0))
        for e in parsed_resume.get('experience', [])
        if isinstance(e, dict)
    )

    contact_info = {
        'email':     parsed_resume.get('email'),
        'phone':     parsed_resume.get('phone'),
        'portfolio': None,
    }
    skill_validation = validate_skills_with_projects(
        skills=skills,
        projects=projects,
        experience_entries=parsed_resume.get('experience', []),
        embedder=embedder,
    )

    jd_comparison_result = None
    jd_keywords = None
    if job_description and job_description.strip():
        parsed_jd = parse_job_description(job_description.strip())
        jd_keywords = list(set(
            parsed_jd.get('keywords', []) +
            parsed_jd.get('required_skills', []) +
            parsed_jd.get('preferred_skills', [])
        ))
        jd_comparison_result = compare_resume_with_jd(
            resume_text=resume_text,
            resume_keywords=keywords,
            resume_skills=skills,
            jd_text=job_description.strip(),
            jd_keywords=jd_keywords,
            embedder=embedder,
            nlp=nlp,
        )

    from backend.utils.file_utils import (
        get_default_grammar_results, get_default_location_results,
    )
    grammar_results  = get_default_grammar_results()
    location_results = get_default_location_results()

    scores = calculate_overall_score(
        text=resume_text,
        parsed_resume=parsed_resume,
        skills=skills,
        keywords=keywords,
        action_verbs=action_verbs,
        skill_validation_results=skill_validation,
        grammar_results=grammar_results,
        location_results=location_results,
        jd_keywords=jd_keywords,
        experience_months=experience_months,
    )
    detailed_feedback = analyze_issues(
        resume_text=resume_text,
        parsed_resume=parsed_resume,
        skills=skills,
        projects=projects,
        action_verbs=action_verbs,
        skill_validation=skill_validation,
        scores=scores,
        contact_info=contact_info,
    )
    _attach_bullet_examples(detailed_feedback, resume_text)

    issues_summary = generate_issues_summary(detailed_feedback)

    validated_raw   = skill_validation.get('validated_skills', [])
    unvalidated_raw = skill_validation.get('unvalidated_skills', [])
    total_skills    = len(validated_raw) + len(unvalidated_raw)
    val_pct         = round((len(validated_raw) / total_skills * 100) if total_skills > 0 else 0, 1)

    categorized_unvalidated = _categorize_unvalidated_skills(unvalidated_raw)
    jd_priority_skills = (
        jd_comparison_result.get('skills_gap', [])
        if isinstance(jd_comparison_result, dict) else []
    )
    quick_action_skills = []
    for skill in jd_priority_skills + unvalidated_raw:
        if skill in unvalidated_raw and skill not in quick_action_skills:
            quick_action_skills.append(skill)
        if len(quick_action_skills) == 5:
            break

    skill_validation_details = {
        "validated": [
            {
                "skill":    item['skill'],
                "projects": item.get('projects', []),
                "evidence": (
                    _find_raw_skill_evidence(item['skill'], resume_text)
                    or item.get('evidence', [])
                ),
            }
            for item in validated_raw
        ],
        "unvalidated":     unvalidated_raw,
        "unvalidated_by_category": categorized_unvalidated,
        "quick_action_skills": quick_action_skills,
        "total":           total_skills,
        "validated_count": len(validated_raw),
        "validation_pct":  val_pct,
    }

    return {
        "ATS_score":          scores['overall_score'],
        "ats_score":          scores['overall_score'],
        "component_scores": {
            "formatting":       scores['formatting_score'],
            "keywords":         scores['keywords_score'],
            "content":          scores['content_score'],
            "skill_validation": scores['skill_validation_score'],
            "ats_compatibility": scores['ats_compatibility_score'],
        },
        "issues_summary":    issues_summary,
        "detailed_feedback": detailed_feedback,
        "jd_match_analysis": jd_comparison_result,
        "jd_comparison":     jd_comparison_result,
        "skills":            skills,
        "matched_keywords":  (
            jd_comparison_result['matched_keywords']
            if jd_comparison_result else list(keywords[:20])
        ),
        "missing_keywords":  (
            jd_comparison_result['missing_keywords']
            if jd_comparison_result else []
        ),
        "strengths": _generate_strengths(parsed_resume, skills, projects, action_verbs, skill_validation, scores),
        "strength_details": _build_strength_details(
            scores,
            parsed_resume,
            metrics,
            section_health,
            skill_validation,
        ),
        "section_health": section_health,
        "metrics": metrics,
        "interpretation":    scores.get('overall_interpretation', ''),
        "skill_validation_details": skill_validation_details,
        "experience_months": experience_months,
    }


def _generate_strengths(
    parsed_resume: Dict, skills: List, projects: List,
    action_verbs: List, skill_validation: Dict, scores: Dict,
) -> List[str]:
    """Generate a list of things the resume does well, based on actual structured data."""
    strengths = []

    if parsed_resume.get('experience'):
        strengths.append("Has a dedicated Experience section")
    if parsed_resume.get('projects') or len(projects) > 0:
        strengths.append("Includes a Projects section showcasing applied skills")
    if parsed_resume.get('education'):
        strengths.append("Education section is present")
    if parsed_resume.get('skills'):
        strengths.append("Clear Skills section with listed technologies")
    if parsed_resume.get('professional_summary', '').strip():
        strengths.append("Professional Summary provides a quick overview")

    if len(skills) >= 8:
        strengths.append(f"Strong skill set — {len(skills)} skills detected")
    if len(action_verbs) >= 5:
        strengths.append(f"Uses {len(action_verbs)} strong action verbs in bullet points")

    validated = skill_validation.get('validated_skills', [])
    if len(validated) >= 3:
        strengths.append(f"{len(validated)} skills are backed by project/experience evidence")

    if scores.get('formatting_score', 0) >= 16:
        strengths.append("Well-formatted and ATS-friendly structure")
    if scores.get('content_score', 0) >= 20:
        strengths.append("Content quality is high with measurable achievements")

    return strengths
