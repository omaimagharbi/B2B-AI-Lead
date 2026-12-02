import './cab.css'
import Shell from './shell'

export const metadata = { title: 'PiloBrain Cabinet' }

export default function CabinetLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>
}
