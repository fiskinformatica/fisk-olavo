import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, getDocs, type DocumentData, type QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { buscarPaginaFirestore } from '../services/paginacaoFirestore';

const MAX_PAGINAS = 5;
type Pagina = { docs: QueryDocumentSnapshot<DocumentData>[]; proxima: boolean };

/** Ordena por ID para incluir também documentos legados sem campos opcionais. */
export function usePaginacaoFirestore(colecao: string, carregarTodos = false) {
  const [pagina, setPagina] = useState(0);
  const [dados, setDados] = useState<Pagina>({ docs: [], proxima: false });
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [revisao, setRevisao] = useState(0);
  const cache = useRef(new Map<number, Pagina>());
  const cursores = useRef(new Map<number, QueryDocumentSnapshot<DocumentData>>());
  const invalidar = useCallback(() => {
    cache.current.clear(); cursores.current.clear();
    setPagina(0); setRevisao(v => v + 1);
  }, []);

  useEffect(() => {
    let ativa = true;
    async function carregar() {
      setLoading(true); setErro('');
      try {
        // A ordenação local inclui campos opcionais ausentes nos cadastros antigos.
        if (carregarTodos) {
          const resultado = await getDocs(collection(db, colecao));
          if (ativa) setDados({ docs: resultado.docs, proxima: false });
          return;
        }
        let resultado = cache.current.get(pagina);
        if (!resultado) {
          const cursor = pagina > 0 ? cursores.current.get(pagina) : undefined;
          if (pagina > 0 && !cursor) throw new Error('Cursor da página indisponível.');
          resultado = await buscarPaginaFirestore(db, colecao, cursor);
          if (!ativa) return;
          const docs = resultado.docs;
          if (docs.length) cursores.current.set(pagina + 1, docs[docs.length - 1]);
          cache.current.set(pagina, resultado);
          if (cache.current.size > MAX_PAGINAS) cache.current.delete(cache.current.keys().next().value!);
        }
        if (ativa) setDados(resultado);
      } catch (error) {
        console.error('Erro ao carregar página:', error);
        if (ativa) setErro('Não foi possível carregar os registros.');
      } finally { if (ativa) setLoading(false); }
    }
    void carregar();
    return () => { ativa = false; };
  }, [colecao, pagina, revisao, carregarTodos]);

  return { ...dados, pagina, loading, erro, invalidar,
    anterior: () => setPagina(p => Math.max(0, p - 1)),
    proximaPagina: () => { if (!loading && dados.proxima) setPagina(p => p + 1); },
  };
}
