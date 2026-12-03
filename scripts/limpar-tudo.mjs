#!/usr/bin/env node

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { getFirestore, collection, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

config({ path: resolve(__dirname, '../.env.local') });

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

async function limparTudo() {
  console.log('');
  console.log('═══════════════════════════════════════');
  console.log('  LIMPEZA COMPLETA DO SISTEMA');
  console.log('═══════════════════════════════════════');
  console.log('');
  
  const senhasPossiveis = ['Fisk2026', 'admin123', 'Admin123', 'admin', '123456'];
  const emailSintetico = `admin${DOMAIN}`;
  
  console.log('🔍 Tentando encontrar e deletar usuários admin do Authentication...');
  console.log('Email de busca:', emailSintetico);
  console.log('');
  
  let deletados = 0;
  
  // Tentar fazer login e deletar com cada senha possível
  for (const senha of senhasPossiveis) {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, emailSintetico, senha);
      console.log(`✅ Admin encontrado com senha: ${senha}`);
      console.log('   UID:', userCredential.user.uid);
      
      // Deletar do Authentication
      await deleteUser(userCredential.user);
      console.log('   ✅ Deletado do Authentication');
      deletados++;
      
      // Pequena pausa
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      if (error.code !== 'auth/wrong-password' && error.code !== 'auth/invalid-credential') {
        console.log(`   ⚠️  ${error.code}`);
      }
    }
  }
  
  if (deletados === 0) {
    console.log('ℹ️  Nenhum usuário encontrado no Authentication (ou senha desconhecida)');
  }
  
  console.log('');
  console.log('🔍 Limpando documentos da coleção usuarios no Firestore...');
  
  try {
    const snapshot = await getDocs(collection(db, 'usuarios'));
    
    if (snapshot.empty) {
      console.log('ℹ️  Nenhum documento encontrado no Firestore');
    } else {
      console.log(`📄 Encontrados ${snapshot.size} documento(s)`);
      
      for (const docSnapshot of snapshot.docs) {
        try {
          await deleteDoc(docSnapshot.ref);
          console.log(`   ✅ Deletado: ${docSnapshot.id}`);
        } catch (error) {
          console.log(`   ⚠️  Erro ao deletar ${docSnapshot.id}: ${error.message}`);
        }
      }
    }
  } catch (error) {
    console.log('⚠️  Erro ao acessar Firestore:', error.message);
    console.log('   (Pode ser erro de permissão - normal se não houver documentos)');
  }
  
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✅ LIMPEZA CONCLUÍDA!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  console.log('Agora execute:');
  console.log('  npm run setup-admin');
  console.log('');
  console.log('Para criar um admin limpo e funcional.');
  console.log('');
  
  process.exit(0);
}

limparTudo().catch((error) => {
  console.error('');
  console.error('❌ Erro fatal:', error);
  console.error('');
  process.exit(1);
});
