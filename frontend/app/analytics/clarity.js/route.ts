// Loader de Microsoft Clarity (mapas de calor + grabaciones del funnel).
// Una sola URL (<basePath>/analytics/clarity.js) para el funnel Next y para las
// landings estáticas de public/lp, que no pueden leer variables de entorno.
// Sin NEXT_PUBLIC_CLARITY_PROJECT_ID devuelve un script vacío (no carga nada).

const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID ?? ''

// Snippet oficial. `c[a]=c[a]||…` respeta la cola que ya haya armado
// lib/analytics.ts si sus eventos llegaron antes que este script.
const snippet = (id: string) => `(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window,document,"clarity","script",${JSON.stringify(id)});
`

export function GET() {
  // El ID de Clarity es alfanumérico; cualquier otra cosa se ignora.
  const body = /^[a-z0-9]{6,20}$/i.test(CLARITY_ID) ? snippet(CLARITY_ID) : '/* clarity deshabilitado */\n'
  return new Response(body, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  })
}
