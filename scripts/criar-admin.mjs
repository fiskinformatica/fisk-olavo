#!/usr/bin/env node

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc, Timestamp, collection, query, where, getDocs } from 'firebase/firestore';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Carregar variáveis de ambiente
config({ path: resolve(__dirname, '../.env.local') });

// Configuração do Firebase
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const DOMAIN = '@sistema-fisk-olavo.internal';

// Dados do admin padrão
const DEFAULT_ADMIN = {
  username: 'admin',
  nome: 'Administrador',
  email: 'admin@limosin.com.br',
  senha: 'Fisk2026',
  role: 'admin'
};

async function verificarAdminExiste() {
  try {
    const usuariosRef = collection(db, 'usuarios');
    const q = query(usuariosRef, where('role', '==', 'admin'), where('ativo', '==', true));
    const snapshot = await getDocs(q);
    
    return !snapshot.empty;
  } catch (error) {
    console.error('❌ Erro ao verificar existência de admin:', error);
    return false;
  }
}

async function criarAdmin(config = DEFAULT_ADMIN) {
  try {
    console.log('');
    console.log('═══════════════════════════════════════');
    console.log('  CRIAÇÃO DE USUÁRIO ADMINISTRADOR');
    console.log('═══════════════════════════════════════');
    console.log('');
    console.log('🔄 Criando usuário administrador...');
    console.log('Username:', config.username);
    console.log('Email real:', config.email);
    
    // Email sintético para autenticação
    const emailSintetico = `${config.username.toLowerCase()}${DOMAIN}`;
    console.log('Email sintético:', emailSintetico);
    console.log('');
    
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
      role: config.role,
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
    console.log('⚠️  IMPORTANTE: Guarde essas credenciais em local seguro!');
    console.log('⚠️  RECOMENDADO: Altere a senha após o primeiro login!');
    console.log('');
    
    process.exit(0);
  } catch (error) {
    console.error('');
    console.error('❌ Erro ao criar administrador:', error.message);
    console.error('');
    
    if (error.code === 'auth/email-already-in-use') {
      console.error('O usuário "' + config.username + '" já existe no sistema.');
      console.error('Se precisar resetá-lo, delete o usuário no Console do Firebase primeiro.');
    } else if (error.code === 'auth/weak-password') {
      console.error('A senha é muito fraca. Use pelo menos 6 caracteres.');
    } else if (error.code === 'auth/network-request-failed') {
      console.error('Erro de conexão com o Firebase. Verifique sua internet.');
    } else if (error.code === 'auth/invalid-api-key') {
      console.error('Chave de API inválida. Verifique o arquivo .env.local');
    }
    
    console.error('');
    process.exit(1);
  }
}

// Verificar argumentos da linha de comando
const args = process.argv.slice(2);
const forceFlag = args.includes('--force') || args.includes('-f');

async function main() {
  if (!forceFlag) {
    const adminExiste = await verificarAdminExiste();
    
    if (adminExiste) {
      console.log('');
      console.log('ℹ️  Sistema já possui administrador configurado.');
      console.log('');
      console.log('Para criar um novo admin mesmo assim, use:');
      console.log('  npm run create-admin -- --force');
      console.log('');
      process.exit(0);
    }
  }
  
  await criarAdmin();
}

main();
