import { Overview } from '@/components/Overview';
import { Showcase } from '@/components/Showcase';
import { isDemo } from '@/lib/demo';

export default function Home() {
  return isDemo ? <Showcase /> : <Overview />;
}
