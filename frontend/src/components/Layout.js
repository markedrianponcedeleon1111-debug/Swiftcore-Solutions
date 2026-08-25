import Navbar from './Navbar';
import Footer from './Footer';

export default function Layout({ children, fullWidth = false }) {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Navbar />
      <main className={`flex-1 w-full ${fullWidth ? '' : 'max-w-6xl mx-auto px-4 sm:px-6 py-8'}`}>
        {children}
      </main>
      <Footer />
    </div>
  );
}
