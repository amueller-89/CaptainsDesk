from pathlib import Path
from base64 import b64encode
root=Path(__file__).parent
def read(name):return (root/name).read_text()
fonts='/*\n'+read('fonts/OFL.txt')+'\n*/\n'
for weight in (400,700):
 data=b64encode((root/f'fonts/DM{weight}.ttf').read_bytes()).decode()
 fonts+=f"@font-face{{font-family:DM;font-weight:{weight};src:url('data:font/ttf;base64,{data}') format('truetype');}}\n"
script='\n'.join(read('src/'+f+'.js') for f in ('model','catalog','wiki','research','placement','routes','flows','blueprint','belt-products','transport','belts','art','icons','app','layout','book'))
assert '</script' not in script
icon=read('design/icon-options/A-cap.svg').strip()
favicon='data:image/svg+xml;base64,'+b64encode(icon.encode()).decode()
brand=icon.replace('<svg ', '<svg width="33" height="33" aria-hidden="true" ', 1)
page=read('src/shell.html').replace('/*FAVICON*/',favicon).replace('<!--BRAND-->',brand)
page=page.replace('/*STYLE*/',fonts+read('src/ui.css')).replace('/*SCRIPT*/',script)
(root/'docs').mkdir(exist_ok=True)
(root/'docs/index.html').write_text(page)
