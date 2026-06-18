import io
import os
import shutil
import logging
import tempfile
import subprocess
import PyPDF2

logger = logging.getLogger('ats_resume_scorer')

# Try importing WeasyPrint, but handle any ImportError/OSError (like missing DLLs on Windows)
try:
    from weasyprint import HTML, CSS
    WEASYPRINT_INSTALLED = True
except (ImportError, OSError) as e:
    logger.warning(f"WeasyPrint is not available (falling back to browser PDF generation): {e}")
    WEASYPRINT_INSTALLED = False

def _find_browser() -> str:
    # Check PATH first
    for browser in ['msedge', 'chrome', 'google-chrome', 'chromium', 'microsoft-edge']:
        path = shutil.which(browser)
        if path:
            return path
            
    # Check common Windows paths
    windows_paths = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    for path in windows_paths:
        if os.path.exists(path):
            return path
            
    # Check common macOS paths
    mac_paths = [
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ]
    for path in mac_paths:
        if os.path.exists(path):
            return path
            
    raise RuntimeError("Could not find Chrome or Microsoft Edge for PDF generation.")

def generate_pdf_using_browser(html_docs: dict[str, str]) -> bytes:
    browser_path = _find_browser()
    temp_dir = tempfile.mkdtemp()
    pdf_paths = []
    
    try:
        # Generate individual PDF files
        for i, (name, html_str) in enumerate(html_docs.items()):
            html_path = os.path.join(temp_dir, f"temp_{i}.html")
            pdf_path = os.path.join(temp_dir, f"temp_{i}.pdf")
            
            with open(html_path, "w", encoding="utf-8") as f:
                f.write(html_str)
                
            cmd = [
                browser_path,
                "--headless",
                "--disable-gpu",
                "--no-sandbox",
                "--no-pdf-header-footer",
                f"--print-to-pdf={pdf_path}",
                html_path
            ]
            
            # Run the browser command
            subprocess.run(cmd, capture_output=True, text=True, check=True)
            pdf_paths.append(pdf_path)
            
        # Merge individual PDF files
        merger = PyPDF2.PdfMerger()
        for pdf_path in pdf_paths:
            merger.append(pdf_path)
            
        pdf_bytes_io = io.BytesIO()
        merger.write(pdf_bytes_io)
        pdf_bytes = pdf_bytes_io.getvalue()
        merger.close()
        return pdf_bytes
        
    finally:
        # Clean up temporary files
        for path in pdf_paths:
            try:
                os.remove(path)
            except Exception:
                pass
        try:
            shutil.rmtree(temp_dir)
        except Exception:
            pass

def generate_combined_pdf(html_docs: dict[str, str]) -> bytes:
    if WEASYPRINT_INSTALLED:
        try:
            documents = []
            for name, html_str in html_docs.items():
                doc = HTML(string=html_str).render()
                documents.append(doc)
            
            first_doc = documents[0]
            for other_doc in documents[1:]:
                for page in other_doc.pages:
                    first_doc.pages.append(page)
                    
            return first_doc.write_pdf()
        except Exception as e:
            logger.warning(f"WeasyPrint failed at runtime (falling back to browser PDF generation): {e}")
            
    # Fallback/alternative using Microsoft Edge or Chrome headless
    logger.info("Generating PDF using headless browser...")
    return generate_pdf_using_browser(html_docs)
