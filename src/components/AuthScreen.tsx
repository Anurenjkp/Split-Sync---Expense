import { useState } from "react";
import { LogIn, Users, ArrowRight, Wallet } from "lucide-react";
import { signInWithPopup, signInWithRedirect } from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";

interface AuthScreenProps {
  onLogin: (user: { uid: string; email: string; displayName: string; photoURL?: string }) => void;
}

export default function AuthScreen({ onLogin }: AuthScreenProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      // In iframes, popup might be blocked, so we try popup first, then redirect as fallback
      const result = await signInWithPopup(auth, googleProvider).catch((err) => {
        console.warn("Popup blocked or failed, trying redirect:", err);
        return signInWithRedirect(auth, googleProvider);
      });
      
      if (result && result.user) {
        onLogin({
          uid: result.user.uid,
          email: result.user.email || "",
          displayName: result.user.displayName || "Google User",
          photoURL: result.user.photoURL || undefined,
        });
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to sign in with Google.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto w-full max-w-md">
        <div className="flex justify-center">
          <div className="h-16 w-16 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-200">
            <Wallet className="h-9 w-9 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900 tracking-tight">
          Split&Sync
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          The ultimate smart bill splitter and expense engine
        </p>
      </div>

      <div className="mt-8 sm:mx-auto w-full max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl border border-slate-100 rounded-2xl sm:px-10">
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg p-3">
              {error}
            </div>
          )}

          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            id="google-signin-btn"
            className="w-full flex justify-center items-center py-3 px-4 border border-slate-200 rounded-xl shadow-sm bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors duration-200"
          >
            {loading ? (
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-500 border-t-transparent mr-2" />
            ) : (
              <LogIn className="h-5 w-5 text-emerald-600 mr-2" />
            )}
            Sign in with Google
          </button>
        </div>

        <div className="mt-4 text-center space-y-2">
          <p className="text-xs text-slate-400">
            Using secure Firestore databases and Firebase Rules
          </p>
          <p className="text-[11px] font-medium text-slate-500/80 uppercase tracking-widest">
            Developed by anurenj
          </p>
        </div>
      </div>
    </div>
  );
}
