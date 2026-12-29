import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/layout/Providers';
import { Footer } from '@/components/common/Footer';

const rawAppUrl=process.env.NEXT_PUBLIC_APP_URL;
const appUrl=rawAppUrl?new URL(rawAppUrl):undefined;
const title='FlowForge — EVM Release Assurance · The Web3 Wizard';
const description='Validate EVM contract release expectations against a pinned canonical block. Read-only runtime code, ownership, role and proxy implementation checks. Open source.';
export const metadata: Metadata={
  ...(appUrl?{metadataBase:appUrl,alternates:{canonical:'/release/index.html'}}:{}),
  title:{default:title,template:'%s · FlowForge'},
  description,
  authors:[{name:'Khalid Murtala · The Web3 Wizard',url:'https://theweb3wizard.xyz'}],
  creator:'The Web3 Wizard',
  openGraph:{title,description,type:'website',siteName:'FlowForge'},
  twitter:{card:'summary',title,description,creator:'@theweb3wizard'},
  robots:{index:false,follow:true}, // Public indexable product is static release workspace.
};
export const viewport:Viewport={themeColor:'#0c1314',colorScheme:'dark',width:'device-width',initialScale:1,maximumScale:5};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en" suppressHydrationWarning><body className="bg-background text-foreground antialiased"><Providers>{children}</Providers><Footer/></body></html>;
}
