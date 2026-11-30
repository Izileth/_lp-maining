import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useLocation, useNavigate, matchPath } from "react-router-dom";
import { Header, Pagination, Ticker } from "./components/Chrome";
import { PRODUTOS, SECOES, type Produto } from "./data";
import type { Engine } from "./motion/engine";
import { useMilksea } from "./hooks/useMilkSea";
import { Colecao, Drop, Inicio, Lojas, Lookbook, type SlideProps } from "./slides";
import { DetalhesProduto } from "./components/DetalhesProduto";

// Mesma ordem de SECOES em data.ts
const SLIDES: ComponentType<SlideProps>[] = [Inicio, Colecao, Lookbook, Drop, Lojas];
const LABELS = SECOES.map((s) => s.rotulo);

function getSlideIndexFromPath(pathname: string): number {
  if (pathname === "/" || pathname === "/inicio") return 0;
  if (pathname.startsWith("/colecao") || pathname.startsWith("/produto")) return 1;
  if (pathname.startsWith("/lookbook")) return 2;
  if (pathname.startsWith("/drop")) return 3;
  if (pathname.startsWith("/lojas")) return 4;
  return 0;
}

export default function App() {
  const root = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Slide inicial baseado na URL acessada no carregamento
  const [initialIndex] = useState(() => getSlideIndexFromPath(window.location.pathname));

  // Rota de produto: suporta /produto/:id e /colecao/:id
  const productMatch =
    matchPath("/produto/:id", location.pathname) ||
    matchPath("/colecao/:id", location.pathname);

  const selectedProduct = useMemo(() => {
    const id = productMatch?.params.id;
    if (!id) return null;
    return PRODUTOS.find((p) => p.id === id) ?? null;
  }, [productMatch?.params.id]);

  // Se a rota for /inicio, normaliza para /
  useEffect(() => {
    if (location.pathname === "/inicio") {
      navigate("/", { replace: true });
    }
  }, [location.pathname, navigate]);

  // Se acessou uma rota de produto inexistente, redireciona para a coleção
  useEffect(() => {
    if (productMatch && !selectedProduct) {
      navigate("/colecao", { replace: true });
    }
  }, [productMatch, selectedProduct, navigate]);

  // Notificação do motor de GSAP para sincronizar URL quando o slide muda por scroll/teclado/swipe
  const handleSlideChange = useCallback(
    (to: number) => {
      const targetSecao = SECOES[to];
      // Se estamos com o modal de produto aberto na coleção, não sobrescreve a URL do produto
      if (productMatch && to === 1) return;
      if (targetSecao && location.pathname !== targetSecao.path) {
        navigate(targetSecao.path, { replace: true });
      }
    },
    [location.pathname, navigate, productMatch],
  );

  useMilksea(root, engine, {
    initialIndex,
    onSlideChange: handleSlideChange,
  });

  // Pausa a navegação entre slides pelo teclado/roda quando o modal de detalhes estiver aberto
  useEffect(() => {
    if (selectedProduct) {
      engine.current?.disable();
    } else {
      engine.current?.enable();
    }
  }, [selectedProduct]);

  // Sincroniza o engine de animação quando o usuário navega pelo browser (Back/Forward) ou links
  useEffect(() => {
    const targetIndex = getSlideIndexFromPath(location.pathname);
    const e = engine.current;
    if (e && e.targetIndex !== targetIndex) {
      e.go(targetIndex, { queue: true });
    }
  }, [location.pathname]);

  // Cliques durante uma transição entram na fila
  const go = useCallback(
    (i: number) => {
      const secao = SECOES[i];
      if (secao) {
        if (location.pathname !== secao.path) {
          navigate(secao.path);
        } else {
          engine.current?.go(i, { queue: true });
        }
      }
    },
    [location.pathname, navigate],
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      const e = engine.current;
      if (e) {
        const next = Math.max(0, Math.min(SLIDES.length - 1, e.index + dir));
        go(next);
      }
    },
    [go],
  );

  const handleSelectProduct = useCallback(
    (produto: Produto) => {
      navigate(`/produto/${produto.id}`);
    },
    [navigate],
  );

  const handleCloseModal = useCallback(() => {
    navigate("/colecao");
  }, [navigate]);

  return (
    <div ref={root} className="mk-paper fixed inset-0 touch-none overflow-hidden">
      <Header labels={LABELS} onNavigate={go} />
      <Pagination labels={LABELS} onNavigate={go} onStep={step} />

      {/* Palco: acima do ticker (h-10). Slides empilhados; o engine alterna a visibilidade */}
      <main className="absolute inset-x-0 top-0 bottom-10 overflow-hidden">
        {SLIDES.map((Slide, i) => (
          <Slide key={i} go={go} onSelectProduct={handleSelectProduct} />
        ))}
        {/* Sombra que escurece o slide que está saindo (entre os dois na ordem de empilhamento) */}
        <div
          data-shade
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-sea opacity-0"
          style={{ zIndex: 1 }}
        />
      </main>

      <Ticker />

      {/* Modal de detalhes do produto com animações GSAP */}
      <DetalhesProduto
        produto={selectedProduct}
        onClose={handleCloseModal}
      />

      {/* Anuncia a seção atual para leitores de tela */}
      <p data-live aria-live="polite" className="sr-only" />

      {/* Cortina da entrada: cobre a tela até as fontes e a foto carregarem */}
      <div data-curtain aria-hidden className="fixed inset-0 z-[70] bg-sea" />
    </div>
  );
}