import re
import os
from pathlib import Path
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable, Preformatted
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    """Two-pass canvas to dynamically compute and print total page numbers."""
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_number(num_pages)
            super().showPage()
        super().save()

    def draw_page_number(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        
        # Header (pages > 1)
        if self._pageNumber > 1:
            self.drawString(40, 810, "ATS Resume Scorer & Optimizer — Master Interview Preparation Guide")
            self.setStrokeColor(colors.HexColor("#E2E8F0"))
            self.setLineWidth(0.5)
            self.line(40, 804, 555, 804)
        
        # Footer
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.5)
        self.line(40, 42, 555, 42)
        
        self.drawString(40, 30, "Confidential — Prepared for Candidate Interview")
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(555, 30, page_str)
        self.restoreState()


def create_interview_pdf(md_path: str, output_pdf_path: str):
    doc = SimpleDocTemplate(
        output_pdf_path,
        pagesize=A4,
        leftMargin=40,
        rightMargin=40,
        topMargin=48,
        bottomMargin=52
    )

    styles = getSampleStyleSheet()

    # Custom typography styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=6,
    )

    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#475569"),
        spaceAfter=15,
    )

    h1_style = ParagraphStyle(
        'Heading1_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=colors.HexColor("#1E3A8A"),
        spaceBefore=16,
        spaceAfter=8,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'Heading2_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11.5,
        leading=15,
        textColor=colors.HexColor("#2563EB"),
        spaceBefore=12,
        spaceAfter=6,
        keepWithNext=True
    )

    h3_style = ParagraphStyle(
        'Heading3_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#334155"),
        spaceBefore=9,
        spaceAfter=4,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body_Custom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.8,
        leading=12.2,
        textColor=colors.HexColor("#1E293B"),
        spaceAfter=5
    )

    bullet_style = ParagraphStyle(
        'Bullet_Custom',
        parent=body_style,
        leftIndent=14,
        firstLineIndent=-10,
        spaceAfter=3
    )

    quote_style = ParagraphStyle(
        'Quote_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=8.8,
        leading=12.5,
        textColor=colors.HexColor("#1E3A8A"),
    )

    code_style = ParagraphStyle(
        'Code_Custom',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=7.2,
        leading=9.5,
        textColor=colors.HexColor("#E2E8F0"),
    )

    table_header_style = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#0F172A"),
    )

    table_cell_style = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=7.8,
        leading=10.5,
        textColor=colors.HexColor("#334155"),
    )

    def sanitize_unicode(text: str) -> str:
        replacements = {
            '│': '|',
            '├': '+',
            '└': '`',
            '┤': '+',
            '┼': '+',
            '─': '-',
            '►': '>',
            '▼': 'v',
            '──►': '-->',
            '◦': 'o',
            '•': '*',
            '—': '-',
            '–': '-',
            '’': "'",
            '‘': "'",
            '“': '"',
            '”': '"',
        }
        # Only replace box/symbol glyphs that Helvetica/Courier may lack
        for old, new in [
            ('──►', '-->'),
            ('│', '|'),
            ('├', '+'),
            ('└', '`'),
            ('┤', '+'),
            ('┼', '+'),
            ('─', '-'),
            ('►', '>'),
            ('▼', 'v'),
            ('◦', 'o'),
        ]:
            text = text.replace(old, new)
        return text

    def clean_math(expr: str) -> str:
        expr = expr.strip()
        # Unwrap \mathbf{...} and \text{...} first so nested \frac{...}{...} matches cleanly
        for macro in (r'\mathbf', r'\text'):
            pattern = re.escape(macro) + r'\{([^{}]*)\}'
            while re.search(pattern, expr):
                expr = re.sub(pattern, r'\1', expr)
        # Handle \frac{a}{b} -> (a) / (b)
        while r'\frac{' in expr:
            new_expr = re.sub(r'\\frac\{([^{}]*)\}\{([^{}]*)\}', r'(\1) / (\2)', expr)
            if new_expr == expr:
                break
            expr = new_expr
        expr = expr.replace(r'\Big', '').replace(r'\big', '').replace(r'\left', '').replace(r'\right', '')
        expr = expr.replace(r'\quad', '   ').replace(r'\qquad', '     ')
        expr = expr.replace(r'\times', ' x ').replace(r'\cdot', ' . ')
        expr = expr.replace(r'\ge', '>=').replace(r'\le', '<=').replace(r'\to', '->')
        expr = expr.replace(r'\%', '%').replace(r'\_', '_').replace(r'\|', '||')
        expr = expr.replace('{', '').replace('}', '')
        expr = re.sub(r'\s+', ' ', expr).strip()
        return expr

    def escape_xml(text: str) -> str:
        return text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

    def clean_inline_formatting(text: str) -> str:
        text = sanitize_unicode(text)

        # Protect inline code spans first
        code_spans = []
        def save_code(m):
            idx = len(code_spans)
            code_spans.append(escape_xml(m.group(1)))
            return f"@@CODE{idx}@@"
        text = re.sub(r'`([^`]+)`', save_code, text)

        # Protect display/inline math spans
        math_spans = []
        def save_math(m):
            idx = len(math_spans)
            math_spans.append(escape_xml(clean_math(m.group(1))))
            return f"@@MATH{idx}@@"
        text = re.sub(r'\$\$([^$]+)\$\$', save_math, text)
        text = re.sub(r'\$([^$]+)\$', save_math, text)

        # Convert markdown links [label](url) -> label (or clickable link for http)
        def replace_link(m):
            label, url = m.group(1), m.group(2)
            if url.startswith(('http://', 'https://')):
                return f"@@LINKSTART{url}@@{label}@@LINKEND@@"
            return label
        text = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', replace_link, text)

        # Escape XML chars in remaining plain text
        text = escape_xml(text)

        # Restore link markers safely
        text = re.sub(r'@@LINKSTART([^@]+)@@', r'<a href="\1" color="#2563EB">', text)
        text = text.replace('@@LINKEND@@', '</a>')

        # Replace bold **xyz** and italic *xyz*
        text = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', text)
        text = re.sub(r'(?<!\*)\*([^*]+)\*(?!\*)', r'<i>\1</i>', text)

        # Restore math and code spans
        for idx, val in enumerate(math_spans):
            text = text.replace(f"@@MATH{idx}@@", f"<b><font color='#0F172A'>{val}</font></b>")
        for idx, val in enumerate(code_spans):
            text = text.replace(f"@@CODE{idx}@@", f'<b><font face="Courier" color="#1E3A8A">{val}</font></b>')

        return text

    content = Path(md_path).read_text(encoding='utf-8')
    lines = content.split('\n')

    story = []
    i = 0
    total_lines = len(lines)

    while i < total_lines:
        line = lines[i]
        stripped = line.strip()

        # Empty line
        if not stripped:
            i += 1
            continue

        # Horizontal rule
        if stripped in ('---', '***', '___'):
            story.append(Spacer(1, 4))
            story.append(HRFlowable(width="100%", thickness=0.6, color=colors.HexColor("#E2E8F0"), spaceAfter=8))
            i += 1
            continue

        # Document Header / Banner
        if stripped.startswith('# ATS Resume Scorer'):
            banner_data = [[
                Paragraph("<b>ATS Resume Scorer &amp; Analyzer</b>", ParagraphStyle('B1', fontName='Helvetica-Bold', fontSize=16, leading=20, textColor=colors.white)),
            ], [
                Paragraph("<b>Comprehensive Master Interview Guide</b> &bull; Architecture, Core ML Engines &amp; Technical Q&amp;A", ParagraphStyle('B2', fontName='Helvetica', fontSize=9, leading=13, textColor=colors.HexColor("#E0E7FF"))),
            ]]
            banner_table = Table(banner_data, colWidths=[515])
            banner_table.setStyle(TableStyle([
                ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#1E3A8A")),
                ('TOPPADDING', (0,0), (-1,-1), 10),
                ('BOTTOMPADDING', (0,0), (-1,-1), 10),
                ('LEFTPADDING', (0,0), (-1,-1), 14),
                ('RIGHTPADDING', (0,0), (-1,-1), 14),
                ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ]))
            story.append(banner_table)
            story.append(Spacer(1, 12))
            i += 1
            continue

        # H1: ## Section
        if stripped.startswith('## '):
            text = clean_inline_formatting(stripped[3:].strip())
            story.append(Paragraph(text, h1_style))
            i += 1
            continue

        # H2: ### Subsection
        if stripped.startswith('### '):
            text = clean_inline_formatting(stripped[4:].strip())
            story.append(Paragraph(text, h2_style))
            i += 1
            continue

        # H3: #### Sub-sub
        if stripped.startswith('#### '):
            text = clean_inline_formatting(stripped[5:].strip())
            story.append(Paragraph(text, h3_style))
            i += 1
            continue

        # Blockquote: > text
        if stripped.startswith('> '):
            quote_lines = []
            while i < total_lines and lines[i].strip().startswith('>'):
                raw_q = lines[i].strip()[1:].strip()
                if raw_q:
                    quote_lines.append(clean_inline_formatting(raw_q))
                i += 1
            
            combined_quote = "<br/>".join(quote_lines)
            quote_p = Paragraph(combined_quote, quote_style)
            q_table = Table([[quote_p]], colWidths=[515])
            q_table.setStyle(TableStyle([
                ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#EFF6FF")),
                ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#BFDBFE")),
                ('LINEBEFORE', (0,0), (-1,-1), 3.5, colors.HexColor("#3B82F6")),
                ('TOPPADDING', (0,0), (-1,-1), 7),
                ('BOTTOMPADDING', (0,0), (-1,-1), 7),
                ('LEFTPADDING', (0,0), (-1,-1), 10),
                ('RIGHTPADDING', (0,0), (-1,-1), 10),
            ]))
            story.append(Spacer(1, 4))
            story.append(q_table)
            story.append(Spacer(1, 6))
            continue

        # Standalone display math: $$...$$
        if stripped.startswith('$$') and stripped.endswith('$$') and len(stripped) > 4:
            expr = escape_xml(clean_math(stripped[2:-2]))
            math_p = Paragraph(f"<b>{expr}</b>", ParagraphStyle('MathBox', parent=body_style, fontName='Helvetica-Bold', fontSize=8.5, leading=12, textColor=colors.HexColor("#1E3A8A"), alignment=1))
            m_table = Table([[math_p]], colWidths=[515])
            m_table.setStyle(TableStyle([
                ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#F8FAFC")),
                ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
                ('TOPPADDING', (0,0), (-1,-1), 5),
                ('BOTTOMPADDING', (0,0), (-1,-1), 5),
                ('LEFTPADDING', (0,0), (-1,-1), 8),
                ('RIGHTPADDING', (0,0), (-1,-1), 8),
            ]))
            story.append(Spacer(1, 3))
            story.append(m_table)
            story.append(Spacer(1, 5))
            i += 1
            continue

        # Code block: ```
        if stripped.startswith('```'):
            code_lines = []
            i += 1
            while i < total_lines and not lines[i].strip().startswith('```'):
                code_lines.append(sanitize_unicode(lines[i]))
                i += 1
            if i < total_lines:
                i += 1 # skip closing ```

            # Adjust font size slightly for wide ASCII diagrams so lines don't overflow 515pt
            max_len = max((len(cl) for cl in code_lines), default=0)
            if len(code_lines) > 30:
                c_font_size = 5.6
            elif max_len > 86:
                c_font_size = 6.2
            elif max_len > 74:
                c_font_size = 6.8
            else:
                c_font_size = 7.2
            c_style = ParagraphStyle(
                'Code_Pre',
                parent=code_style,
                fontSize=c_font_size,
                leading=c_font_size * 1.25,
            )
            code_text = "\n".join(code_lines) if code_lines else " "
            code_p = Preformatted(code_text, c_style)
            code_table = Table([[code_p]], colWidths=[515])
            code_table.setStyle(TableStyle([
                ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#0F172A")),
                ('TOPPADDING', (0,0), (-1,-1), 7),
                ('BOTTOMPADDING', (0,0), (-1,-1), 7),
                ('LEFTPADDING', (0,0), (-1,-1), 10),
                ('RIGHTPADDING', (0,0), (-1,-1), 10),
            ]))
            story.append(Spacer(1, 3))
            story.append(code_table)
            story.append(Spacer(1, 6))
            continue

        # Markdown Table: | Col1 | Col2 |
        if stripped.startswith('|') and '|' in stripped[1:]:
            table_rows = []
            while i < total_lines and lines[i].strip().startswith('|'):
                row_line = lines[i].strip()
                # Skip divider row |---|---|
                if re.match(r'^\|[\s\-:]+(\|[\s\-:]+)+\|$', row_line):
                    i += 1
                    continue
                cells = [c.strip() for c in row_line.strip('|').split('|')]
                table_rows.append(cells)
                i += 1
            
            if table_rows:
                # Format cells into Paragraphs
                num_cols = len(table_rows[0])
                # Determine sensible column widths that sum to 515
                if num_cols == 2:
                    col_widths = [160, 355]
                elif num_cols == 3:
                    col_widths = [115, 140, 260]
                elif num_cols == 4:
                    col_widths = [100, 100, 115, 200]
                else:
                    col_widths = [515 / num_cols] * num_cols

                formatted_table_data = []
                for row_idx, r in enumerate(table_rows):
                    row_cells = []
                    # pad cells if row has fewer columns
                    padded = r + [''] * (num_cols - len(r))
                    for col_idx, cell_text in enumerate(padded[:num_cols]):
                        clean_text = clean_inline_formatting(cell_text)
                        if row_idx == 0:
                            p = Paragraph(f"<b>{clean_text}</b>", table_header_style)
                        else:
                            p = Paragraph(clean_text, table_cell_style)
                        row_cells.append(p)
                    formatted_table_data.append(row_cells)

                t = Table(formatted_table_data, colWidths=col_widths)
                t.setStyle(TableStyle([
                    ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#F1F5F9")),
                    ('BOTTOMPADDING', (0,0), (-1,-1), 4),
                    ('TOPPADDING', (0,0), (-1,-1), 4),
                    ('LEFTPADDING', (0,0), (-1,-1), 6),
                    ('RIGHTPADDING', (0,0), (-1,-1), 6),
                    ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
                    ('VALIGN', (0,0), (-1,-1), 'TOP'),
                ]))
                story.append(Spacer(1, 4))
                story.append(t)
                story.append(Spacer(1, 6))
            continue

        # Bullet list: - item or * item
        if stripped.startswith(('- ', '* ')):
            bullet_text = clean_inline_formatting(stripped[2:].strip())
            p = Paragraph(f"&bull;&nbsp;&nbsp;{bullet_text}", bullet_style)
            story.append(p)
            i += 1
            continue

        # Numbered list: 1. item
        numbered_match = re.match(r'^(\d+)\.\s+(.*)$', stripped)
        if numbered_match:
            num = numbered_match.group(1)
            item_text = clean_inline_formatting(numbered_match.group(2).strip())
            p = Paragraph(f"<b>{num}.</b>&nbsp;&nbsp;{item_text}", bullet_style)
            story.append(p)
            i += 1
            continue

        # Standard paragraph text
        cleaned_body = clean_inline_formatting(stripped)
        story.append(Paragraph(cleaned_body, body_style))
        i += 1

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"PDF generated successfully at: {output_pdf_path}")


if __name__ == "__main__":
    md_file = "INTERVIEW_PREP_GUIDE.md"
    pdf_out = "ATS_Resume_Scorer_Interview_Prep_Guide.pdf"
    create_interview_pdf(md_file, pdf_out)
