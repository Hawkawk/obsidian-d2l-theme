"""把 fonts/ 里的字体内嵌进 theme.src.css，生成 theme.css，可选安装到指定 vault。
用法: python3 build.py [vault 路径]"""
import base64, pathlib, shutil, sys
R = pathlib.Path(__file__).parent
faces = []
for line in (R / "fonts/ranges.txt").read_text().splitlines():
    name, _, rng = line.split()
    data = base64.b64encode((R / f"fonts/{name}.woff2").read_bytes()).decode()
    style = "italic" if name.startswith("i-") else "normal"
    faces.append(f"@font-face {{ font-family: 'D2L Source Sans 3'; font-style: {style}; font-weight: 400 700; "
                 f"src: url(data:font/woff2;base64,{data}) format('woff2'); unicode-range: {rng}; }}")
src = (R / "theme.src.css").read_text()
assert src.count("/*__FONTS__*/") == 1
(R / "theme.css").write_text(src.replace("/*__FONTS__*/", "\n".join(faces)))
if len(sys.argv) > 1:
    dst = pathlib.Path(sys.argv[1]) / ".obsidian/themes/D2L"
    dst.mkdir(parents=True, exist_ok=True)
    for f in ("manifest.json", "theme.css"):
        shutil.copy(R / f, dst)
    print("installed:", dst)
