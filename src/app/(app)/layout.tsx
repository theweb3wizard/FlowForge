import { redirect } from 'next/navigation';
export default function AuthenticatedLayout(){
  // Defence in depth beyond the Next routing redirects.
  redirect('/release/index.html');
}
