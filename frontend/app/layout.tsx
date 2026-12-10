import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'Aura — A little clarity. Endless possibility.',description:'Your thoughtful AI workspace. Think, create, and make progress with Aura.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}
