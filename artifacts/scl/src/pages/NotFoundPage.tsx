import { useLocation } from "wouter";

export default function NotFoundPage() {
  const [, navigate] = useLocation();
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-slate-900 mb-2">404</h1>
        <p className="text-slate-600 mb-6">Page not found</p>
        <button
          onClick={() => navigate("/")}
          className="px-6 py-2.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700"
        >
          Go Home
        </button>
      </div>
    </div>
  );
}
