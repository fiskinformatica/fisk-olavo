#!/usr/bin/env node

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { getFirestore, collection, query, where, getDocs, deleteDoc, doc } from 'firebase/firestore';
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

async function encontrarAdminNoFirestore() {
  try {
    console.log('🔍 Buscando admin no Firestore...');
    const usuariosRef = collection(db, 'usuarios');
    const q = query(usuariosRef, where('username', '==', 'admin'));
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      console.log('ℹ️  Nenhum documento de admin encontrado no Firestore');
      return null;
    }
    
    const docData = snapshot.docs[0];
    console.log('✅ Admin encontrado no Firestore com UID:', docData.id);
    return { uid: docData.id, docRef: docData.ref };
  } catch (error) {
    console.error('❌ Erro ao buscar admin no Firestore:', error.message);
    return null;
  }
}

async function deletarAdminNoFirestore(uid) {
  try {
    console.log('🗑️  Deletando documento do admin no Firestore...');
    await deleteDoc(doc(db, 'usuarios', uid));
    console.log('✅ Documento deletado do Firestore');
    return true;
  } catch (error) {
    console.error('❌ Erro ao deletar documento:', error.message);
    return false;
  }
}

async function deletarAdminNoAuth() {
  try {
    const emailSintetico = `admin${DOMAIN}`;
    
    // Tentar algumas senhas comuns para fazer login e deletar
    const senhasPossiveis = ['Fisk2026', 'admin123', 'Admin123', 'admin', '123456'];
    
    console.log('🔑 Tentando fazer login para deletar usuário do Authentication...');
    
    let userCredential = null;
    let senhaCorreta = null;
    
    for (const senha of senhasPossiveis) {
      try {
        userCredential = await signInWithEmailAndPassword(auth, emailSintetico, senha);
        senhaCorreta = senha;
        console.log(`✅ Login bem-sucedido com senha: ${senha}`);
        break;
      } catch (error) {
        // Continua tentando
      }
    }
    
    if (userCredential) {
      console.log('🗑️  Deletando usuário do Authentication...');
      await deleteUser(userCredential.user);
      console.log('✅ Usuário deletado do Authentication');
      return true;
    } else {
      console.log('⚠️  Não foi possível fazer login. Você precisará deletar manualmente no Console do Firebase.');
      console.log('   1. Acesse: https://console.firebase.google.com');
      console.log('   2. Vá em Authentication > Users');
      console.log(`   3. Encontre o email: ${emailSintetico}`);
      console.log('   4. Delete o usuário');
      return false;
    }
  } catch (error) {
    console.error('❌ Erro ao deletar do Authentication:', error.message);
    return false;
  }
}

async function resetarAdmin() {
  console.log('');
  console.log('═══════════════════════════════════════');
  console.log('  RESET DO ADMINISTRADOR');
  console.log('═══════════════════════════════════════');
  console.log('');
  
  // Passo 1: Deletar do Firestore
  const adminDoc = await encontrarAdminNoFirestore();
  if (adminDoc) {
    await deletarAdminNoFirestore(adminDoc.uid);
  }
  
  // Passo 2: Deletar do Authentication
  await deletarAdminNoAuth();
  
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✅ RESET CONCLUÍDO!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  console.log('Agora execute:');
  console.log('  npm run create-admin -- --force');
  console.log('');
  console.log('Para criar um novo admin com credenciais padrão.');
  console.log('');
  
  process.exit(0);
}

resetarAdmin().catch((error) => {
  console.error('');
  console.error('❌ Erro fatal:', error);
  console.error('');
  process.exit(1);
});
