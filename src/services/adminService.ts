import { createUserWithEmailAndPassword } from 'firebase/auth';
import { collection, query, where, getDocs, doc, setDoc, Timestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

const DOMAIN = '@sistema-fisk-olavo.internal';

export interface AdminConfig {
  username: string;
  nome: string;
  email: string;
  senha: string;
}

const DEFAULT_ADMIN: AdminConfig = {
  username: 'admin',
  nome: 'Administrador',
  email: 'admin@limosin.com.br',
  senha: 'Fisk2026'
};

/**
 * Verifica se existe pelo menos um usuário com role 'admin' no sistema
 */
export async function verificarAdminExiste(): Promise<boolean> {
  try {
    const usuariosRef = collection(db, 'usuarios');
    const q = query(usuariosRef, where('role', '==', 'admin'), where('ativo', '==', true));
    const snapshot = await getDocs(q);
    
    return !snapshot.empty;
  } catch (error) {
    console.error('Erro ao verificar existência de admin:', error);
    return false;
  }
}

/**
 * Cria um usuário administrador no sistema
 */
export async function criarAdmin(config: AdminConfig = DEFAULT_ADMIN): Promise<{ success: boolean; uid?: string; error?: string }> {
  try {
    console.log('🔄 Criando usuário administrador...');
    console.log('Username:', config.username);
    
    // Email sintético para autenticação
    const emailSintetico = `${config.username.toLowerCase()}${DOMAIN}`;
    
    // Criar usuário no Firebase Authentication
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      emailSintetico,
      config.senha
    );
    
    const uid = userCredential.user.uid;
    console.log('✅ Usuário criado no Authentication com UID:', uid);
    
    // Criar documento no Firestore
    await setDoc(doc(db, 'usuarios', uid), {
      username: config.username.toLowerCase(),
      nome: config.nome,
      email: config.email,
      role: 'admin',
      ativo: true,
      criadoEm: Timestamp.now(),
      atualizadoEm: Timestamp.now(),
    });
    
    console.log('✅ Documento criado no Firestore');
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ ADMINISTRADOR CRIADO COM SUCESSO!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');
    console.log('Dados de acesso:');
    console.log('  Username:', config.username);
    console.log('  Senha:', config.senha);
    console.log('  Email:', config.email);
    console.log('  UID:', uid);
    console.log('');
    
    return { success: true, uid };
  } catch (error: any) {
    console.error('❌ Erro ao criar administrador:', error);
    
    let errorMessage = 'Erro desconhecido';
    
    if (error.code === 'auth/email-already-in-use') {
      errorMessage = 'O usuário já existe no sistema';
    } else if (error.code === 'auth/weak-password') {
      errorMessage = 'A senha é muito fraca. Use pelo menos 6 caracteres';
    } else if (error.code === 'auth/network-request-failed') {
      errorMessage = 'Erro de conexão. Verifique sua internet';
    }
    
    return { success: false, error: errorMessage };
  }
}

/**
 * Verifica e cria admin padrão se não existir nenhum
 * Retorna true se um admin foi criado, false se já existia
 */
export async function inicializarAdminPadrao(): Promise<boolean> {
  try {
    const adminExiste = await verificarAdminExiste();
    
    if (adminExiste) {
      console.log('ℹ️ Sistema já possui administrador configurado');
      return false;
    }
    
    console.log('⚠️ Nenhum administrador encontrado. Criando admin padrão...');
    const resultado = await criarAdmin();
    
    if (resultado.success) {
      console.log('⚠️ IMPORTANTE: Altere as credenciais padrão após o primeiro login!');
      return true;
    } else {
      console.error('❌ Falha ao criar admin padrão:', resultado.error);
      return false;
    }
  } catch (error) {
    console.error('❌ Erro ao inicializar admin padrão:', error);
    return false;
  }
}
