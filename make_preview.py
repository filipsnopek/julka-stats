# Vygeneruje Index.preview.html: jeden súbor (HTML + app.js + testovacie dáta) len na náhľad v chate.
import re
s=open('index.html',encoding='utf8').read()
app=open('app.js',encoding='utf8').read()
mock=open('preview_mock.js',encoding='utf8').read()
s=s.replace('<script src="config.js"></script>','')
s=s.replace('<script src="app.js"></script>','<script>\n'+app+'\n</script>')
s=s.replace('<body>','<body>\n<script>\n'+mock+'</script>',1)
import base64,glob,os,json
ms={os.path.basename(f)[:-5]:'data:image/webp;base64,'+base64.b64encode(open(f,'rb').read()).decode() for f in glob.glob('ms/*.webp') if not os.path.basename(f).startswith('bg_')}
for n in ('light','dark'):
    for k in ('bg_','bg_m_'):
        s=s.replace('url(ms/%s%s.webp)'%(k,n),'url(data:image/webp;base64,'+base64.b64encode(open('ms/%s%s.webp'%(k,n),'rb').read()).decode()+')')
s=s.replace('ms/${n.slice(2)}.webp','${window.__MS[n.slice(2)]}')
s=s.replace('<body>','<body>\n<script>window.__MS='+json.dumps(ms)+'</script>',1)
open('Index.preview.html','w',encoding='utf8').write(s)
print('Index.preview.html hotový')
