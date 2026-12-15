from pathlib import Path
import re
import streamlit as st
import streamlit.components.v1 as components

BASE = Path(__file__).resolve().parent
PAGES = {
    "Beranda": ("index.html", 1550),
    "Data": ("data.html", 2300),
    "Studio ramalan": ("studio.html", 2600),
    "Metode": ("metode.html", 1900),
}

st.set_page_config(
    page_title="Peramalan Wisman Indonesia",
    page_icon="📈",
    layout="wide",
    initial_sidebar_state="expanded",
)

st.title("Peramalan Wisman Indonesia")
st.caption("Aplikasi peramalan jumlah kedatangan wisatawan mancanegara ke Indonesia menggunakan Random Forest.")

with st.sidebar:
    st.header("Navigasi")
    selected_page = st.radio("Pilih halaman", list(PAGES.keys()), label_visibility="collapsed")
    st.divider()
    st.caption("Data dasar: Badan Pusat Statistik (BPS), 2020–2025.")
    csv_path = BASE / "data" / "dataset.csv"
    if csv_path.exists():
        st.download_button(
            "Unduh dataset CSV",
            data=csv_path.read_bytes(),
            file_name="dataset-wisman.csv",
            mime="text/csv",
            use_container_width=True,
        )
    st.caption("Pengaturan model dan perhitungan ramalan tersedia pada halaman Studio ramalan.")


def build_page(filename: str) -> str:
    html = (BASE / filename).read_text(encoding="utf-8")
    css = (BASE / "css" / "style.css").read_text(encoding="utf-8")
    html = re.sub(r'<link[^>]+href=["\']css/style\.css["\'][^>]*>', "<style>" + css + "</style>", html, flags=re.I)

    def inline_script(match):
        src = match.group(1)
        asset = BASE / src
        if not asset.is_file():
            raise FileNotFoundError(f"Aset JavaScript tidak ditemukan: {src}")
        code = asset.read_text(encoding="utf-8")
        return "<script>\n" + code + "\n</script>"

    html = re.sub(r'<script\s+src=["\']([^"\']+)["\']\s*></script>', inline_script, html, flags=re.I)
    # Navigasi antarhalaman disediakan melalui menu Streamlit di sidebar.
    html = re.sub(r'href=["\'](?:index|data|studio|metode)\.html["\']', 'href="#"', html, flags=re.I)
    # Tautan CSV lokal digantikan dengan tombol unduh Streamlit di sidebar.
    html = html.replace('href="data/dataset.csv"', 'href="#dataset-csv"')
    return html

page_file, page_height = PAGES[selected_page]
try:
    components.html(build_page(page_file), height=page_height, scrolling=True)
except Exception as exc:
    st.error("Halaman tidak dapat dimuat. Periksa kelengkapan file HTML, CSS, dan JavaScript.")
    st.exception(exc)
