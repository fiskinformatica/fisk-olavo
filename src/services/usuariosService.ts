import { 
  collection, 
  query, 
  where, 
  getDocs,
  doc,
  setDoc,
  updateDoc,
  Timestamp
} from 'firebase/firestore';
import { 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from 'firebase/auth';
import { db, auth, getSecondaryAuth } from '../lib/firebase';

const DOMAIN = '@sistema-fisk-olavo.internal';

/**
 * Converte username para email sintético
 * Ex: "funcionario01" -> "funcionario01@sistema-fisk-olavo.internal"
 */
export function usernameParaEmail(username: string): string {
  return `${username.toLowerCase()}${DOMAIN}`;
}

/**
 * Extrai username do email sintético
 * Ex: "funcionario01@sistema-fisk-olavo.internal" -> "funcionario01"
 */
export function emailParaUsername(email: string): string {
  return email.replace(DOMAIN, '');
}

/**
 * Verifica se um username já existe (case-insensitive)
 */
export async function verificarUsernameExiste(username: string): Promise<boolean> {
  try {
    const usernameLower = username.toLowerCase();
    const q = query(
      collection(db, 'usuarios'),
      where('username', '==', usernameLower)
    );
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  } catch (error) {
    console.error('Erro ao verificar username:', error);
    return false;
  }
}

/**
 * Busca usuário por username
 */
export async function buscarUsuarioPorUsername(username: string) {
  try {
    const usernameLower = username.toLowerCase();
    const q = query(
      collection(db, 'usuarios'),
      where('username', '==', usernameLower)
    );
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      return null;
    }
    
    const doc = snapshot.docs[0];
    const data = doc.data();
    
    return {
      uid: doc.id,
      username: data.username,
      nome: data.nome,
      email: data.email,
      role: data.role,
      ativo: data.ativo,
      criadoEm: data.criadoEm?.toDate() || new Date(),
      atualizadoEm: data.atualizadoEm?.toDate(),
    };
  } catch (error) {
    console.error('Erro ao buscar usuário:', error);
    return null;
  }
}

/**
 * Faz login com username e senha
 */
export async function loginComUsername(username: string, senha: string) {
  try {
    const identificador = username.trim().toLowerCase();
    const email = identificador.includes('@') ? identificador : usernameParaEmail(identificador);
    const userCredential = await signInWithEmailAndPassword(auth, email, senha);
    return { sucesso: true, user: userCredential.user };
  } catch (error: any) {
    console.error('Erro no login:', error);
    
    let mensagem = 'Erro ao fazer login';
    if (error.code === 'auth/invalid-credential' || 
        error.code === 'auth/user-not-found' || 
        error.code === 'auth/wrong-password') {
      mensagem = 'Usuário ou senha incorretos';
    } else if (error.code === 'auth/too-many-requests') {
      mensagem = 'Muitas tentativas. Tente novamente mais tarde';
    }
    
    return { sucesso: false, mensagem };
  }
}

/**
 * Cria novo usuário (apenas admin pode executar)
 * Usa uma instância secundária de Auth para não fazer logout do usuário atual
 */
export async function criarUsuario(
  username: string,
  nome: string,
  senha: string,
  role: 'admin' | 'funcionario'
): Promise<{ sucesso: boolean; mensagem: string; uid?: string }> {
  try {
    // Validar username
    const usernameClean = username.toLowerCase().trim();
    
    if (usernameClean.length < 3) {
      return { sucesso: false, mensagem: 'Username deve ter pelo menos 3 caracteres' };
    }
    
    if (!/^[a-z0-9_]+$/.test(usernameClean)) {
      return { sucesso: false, mensagem: 'Username deve conter apenas letras minúsculas, números e underscore' };
    }
    
    // Verificar se username já existe
    const existe = await verificarUsernameExiste(usernameClean);
    if (existe) {
      return { sucesso: false, mensagem: 'Este username já está em uso' };
    }
    
    // Criar email sintético
    const email = usernameParaEmail(usernameClean);
    
    // Usar auth secundário para não fazer logout do admin atual
    const secondaryAuth = getSecondaryAuth();
    
    // Criar usuário no Firebase Authentication
    const userCredential = await createUserWithEmailAndPassword(secondaryAuth, email, senha);
    const uid = userCredential.user.uid;
    
    // Fazer logout da instância secundária imediatamente
    await secondaryAuth.signOut();
    
    // Criar documento no Firestore
    await setDoc(doc(db, 'usuarios', uid), {
      username: usernameClean,
      nome: nome.trim(),
      email,
      role,
      ativo: true,
      criadoEm: Timestamp.now(),
      atualizadoEm: Timestamp.now(),
    });
    
    return { 
      sucesso: true, 
      mensagem: 'Usuário criado com sucesso', 
      uid 
    };
  } catch (error: any) {
    console.error('Erro ao criar usuário:', error);
    
    let mensagem = 'Erro ao criar usuário';
    if (error.code === 'auth/email-already-in-use') {
      mensagem = 'Este usuário já existe';
    } else if (error.code === 'auth/weak-password') {
      mensagem = 'Senha muito fraca. Use pelo menos 6 caracteres';
    }
    
    return { sucesso: false, mensagem };
  }
}

/**
 * Atualiza dados do usuário (exceto senha)
 */
export async function atualizarUsuario(
  uid: string,
  dados: {
    nome?: string;
    role?: 'admin' | 'funcionario';
    ativo?: boolean;
  }
): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    if (auth.currentUser?.uid === uid && (dados.ativo === false || (dados.role && dados.role !== 'admin'))) {
      return { sucesso: false, mensagem: 'Você não pode remover seu próprio acesso administrativo.' };
    }
    const dadosAtualizacao: any = {
      ...dados,
      atualizadoEm: Timestamp.now(),
      atualizadoPor: auth.currentUser?.uid || '',
    };
    
    if (dados.nome) {
      dadosAtualizacao.nome = dados.nome.trim();
    }
    
    await updateDoc(doc(db, 'usuarios', uid), dadosAtualizacao);
    
    return { sucesso: true, mensagem: 'Usuário atualizado com sucesso' };
  } catch (error) {
    console.error('Erro ao atualizar usuário:', error);
    return { sucesso: false, mensagem: 'Erro ao atualizar usuário' };
  }
}

/**
 * Redefine senha do usuário
 * Nota: Requer Firebase Admin SDK ou uso do Console do Firebase
 */
export async function redefinirSenha(
  username: string
): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    // Buscar usuário
    const usuario = await buscarUsuarioPorUsername(username);
    
    if (!usuario) {
      return { sucesso: false, mensagem: 'Usuário não encontrado' };
    }
    
    // IMPORTANTE: Esta abordagem requer Firebase Admin SDK no backend
    // Para produção, considere usar Firebase Admin SDK ou Cloud Functions
    
    return { 
      sucesso: false, 
      mensagem: 'Redefinição de senha requer Firebase Admin SDK. Use o console do Firebase.' 
    };
  } catch (error) {
    console.error('Erro ao redefinir senha:', error);
    return { sucesso: false, mensagem: 'Erro ao redefinir senha' };
  }
}

/**
 * Lista todos os usuários (apenas para admin)
 */
export async function listarUsuarios() {
  try {
    const snapshot = await getDocs(collection(db, 'usuarios'));
    
    return snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        uid: doc.id,
        username: data.username,
        nome: data.nome,
        email: data.email,
        role: data.role,
        ativo: data.ativo,
        criadoEm: data.criadoEm?.toDate() || new Date(),
        atualizadoEm: data.atualizadoEm?.toDate(),
      };
    });
  } catch (error) {
    console.error('Erro ao listar usuários:', error);
    return [];
  }
}
