# Vygeneruje Index.preview.html: jeden súbor (HTML + app.js + testovacie dáta) len na náhľad v chate.
import re
s=open('index.html',encoding='utf8').read()
app=open('app.js',encoding='utf8').read()
mock=open('preview_mock.js',encoding='utf8').read()
s=s.replace('<script src="config.js"></script>','')
s=s.replace('<script src="app.js"></script>','<script>\n'+app+'\n</script>')
s=s.replace('<body>','<body>\n<script>\n'+mock+'</script>',1)
open('Index.preview.html','w',encoding='utf8').write(s)
print('Index.preview.html hotový')
