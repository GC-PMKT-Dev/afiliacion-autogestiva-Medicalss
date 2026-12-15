import { redirect } from 'next/navigation'

// La raíz no tiene pantalla propia: siempre al login (que ya manda a cada rol a
// su home si hay sesión). basePath lo agrega redirect() solo.
export default function RootPage() {
  redirect('/login')
}
