import { Link } from 'wouter';
import { Button } from '../components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6 font-display font-bold text-2xl">
        404
      </div>
      <h1 className="text-3xl font-display font-medium tracking-tight mb-2">Page Not Found</h1>
      <p className="text-muted-foreground max-w-md mb-8">
        We couldn't find the page you're looking for. It might have been moved or doesn't exist.
      </p>
      <Link href="/" className="inline-flex items-center justify-center rounded-full text-sm font-medium transition-colors bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-8">
        Return Home
      </Link>
    </div>
  );
}