import { Link } from 'react-router-dom';
import { buttonVariants } from '@/shared/ui';

export function NotFoundPage() {
  return (
    <div className="grid place-items-center py-16 text-center">
      <div>
        <div className="bg-gradient-to-br from-blue-500 to-sky-400 bg-clip-text text-7xl font-extrabold text-transparent">404</div>
        <h2 className="mt-2 text-xl font-bold">Page not found</h2>
        <p className="mt-1.5 text-muted-foreground">The page you are looking for doesn't exist or was moved.</p>
        <Link to="/" className={buttonVariants({ className: 'mt-5' })}>
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
