import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { 
  User,
  signOut as firebaseSignOut,
  onAuthStateChanged
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Usuario } from '../types';

interface AuthContextType {
  user: User | null;
  usuario: Usuario | null;
  loading: boolean;
  signOut: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeUsuario: (() => void) | undefined;
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      unsubscribeUsuario?.();
      setUser(firebaseUser);
      
      if (firebaseUser) {
        unsubscribeUsuario = onSnapshot(doc(db, 'usuarios', firebaseUser.uid), userDoc => {
          
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setUsuario({
              uid: firebaseUser.uid,
              username: userData.username,
              nome: userData.nome,
              email: userData.email,
              role: userData.role,
              ativo: userData.ativo,
              criadoEm: userData.criadoEm?.toDate() || new Date(),
              atualizadoEm: userData.atualizadoEm?.toDate(),
            });
          } else {
            setUsuario(null);
          }
          setLoading(false);
        }, error => {
          console.error('Erro ao carregar usuário:', error);
          setUsuario(null);
          setLoading(false);
        });
      } else {
        setUsuario(null);
        setLoading(false);
      }
    });

    return () => { unsubscribe(); unsubscribeUsuario?.(); };
  }, []);

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const isAdmin = usuario?.role === 'admin';

  return (
    <AuthContext.Provider value={{ user, usuario, loading, signOut, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}
