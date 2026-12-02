import { Link } from 'wouter';
import { Button } from '../components/ui/button';
import { ArrowRight, Globe, Users, BookOpen, ChevronRight } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="px-6 py-6 md:px-12 flex justify-between items-center z-10 relative max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <div className="rounded-md bg-[#2756B4] px-3 py-2 shadow-md">
            <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Jack Kent Cooke Foundation" className="h-7 w-auto" />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/sign-in" className="text-sm font-medium hover:text-primary transition-colors">
            Log In
          </Link>
          <Link href="/sign-up" className="hidden sm:inline-flex bg-primary hover:bg-primary/90 text-primary-foreground h-10 px-6 items-center justify-center rounded-full font-medium transition-colors">
            Join Community
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center">
        {/* Hero Section */}
        <section className="w-full px-6 py-20 md:py-32 flex flex-col items-center text-center relative overflow-hidden max-w-7xl mx-auto">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary/5 blur-[100px] rounded-full pointer-events-none -z-10" />
          
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
            Welcome to the JKCF Member Community
          </div>
          
          <h1 className="text-5xl md:text-7xl font-display font-medium max-w-4xl tracking-tight text-balance leading-[1.1] mb-6 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-150 fill-mode-both">
            A shared journey of <span className="text-primary italic font-serif pr-2">excellence</span> & connection
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mb-10 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-300 fill-mode-both">
            Connect with fellow Scholars and Alumni. Discover exclusive opportunities, events, and a network dedicated to your ongoing success.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto animate-in fade-in slide-in-from-bottom-6 duration-700 delay-500 fill-mode-both">
            <Link href="/sign-up" className="inline-flex items-center justify-center bg-primary hover:bg-primary/90 text-primary-foreground h-14 px-8 text-base rounded-full shadow-lg shadow-primary/20 font-medium transition-all group w-full sm:w-auto">
                Create Account
                <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link href="/sign-in" className="inline-flex items-center justify-center border border-input bg-background hover:bg-accent hover:text-accent-foreground h-14 px-8 text-base rounded-full font-medium transition-colors w-full sm:w-auto">
                Sign In
            </Link>
          </div>
        </section>

        {/* Value Props */}
        <section className="w-full px-6 py-20 bg-card border-y max-w-7xl mx-auto rounded-3xl mb-20 shadow-sm relative overflow-hidden">
          <div className="grid md:grid-cols-3 gap-12 relative z-10">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                <Users className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-display font-medium mb-3">Global Network</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Connect with thousands of scholars across the globe. Find mentors in your field or peers in your city.
              </p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                <Globe className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-display font-medium mb-3">Exclusive Opportunities</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Access job postings, internships, and research roles shared directly by alumni and partners.
              </p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                <BookOpen className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-display font-medium mb-3">Ongoing Support</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Register for community events, skill-building workshops, and regional chapter meetups.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full py-10 px-6 border-t text-center text-muted-foreground text-sm">
        <p>© {new Date().getFullYear()} Jack Kent Cooke Foundation. All rights reserved.</p>
      </footer>
    </div>
  );
}