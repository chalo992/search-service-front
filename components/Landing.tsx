'use client';

import { useEffect, useState } from 'react';

/**
 * Vista inicial pública (sin sesión): presenta la plataforma y lleva al login
 * o al registro con Google (Auth0). Mismo estilo visual que el resto de la app.
 */

interface LandingProps {
  onLogin: () => void;
  onSignup: () => void;
}

// ---- Demo animada del buscador (datos de ejemplo) ----
const DEMOS = [
  {
    query: 'recetas sin tacc',
    site: 'Blog de cocina',
    results: [
      { title: 'Pizza sin TACC con harina de arroz', url: 'cocina.com/recetas/pizza-sin-tacc', score: 98 },
      { title: 'Budín de banana apto celíacos', url: 'cocina.com/recetas/budin-banana', score: 91 },
      { title: 'Guía: cómo leer etiquetas sin TACC', url: 'cocina.com/guias/etiquetas', score: 84 },
    ],
  },
  {
    query: 'política de devoluciones',
    site: 'Tienda online',
    results: [
      { title: 'Cambios y devoluciones: plazos y pasos', url: 'tienda.com/ayuda/devoluciones', score: 97 },
      { title: 'Garantía de productos electrónicos', url: 'tienda.com/ayuda/garantia', score: 88 },
      { title: 'Envíos a todo el país', url: 'tienda.com/ayuda/envios', score: 72 },
    ],
  },
  {
    query: 'licencia por estudio',
    site: 'Intranet de RR. HH.',
    results: [
      { title: 'Licencias especiales: estudio y exámenes', url: 'rrhh.empresa.com/licencias/estudio', score: 99 },
      { title: 'Cómo pedir días desde el portal', url: 'rrhh.empresa.com/portal/solicitudes', score: 86 },
      { title: 'Convenio colectivo — capítulo 4', url: 'rrhh.empresa.com/convenio/cap-4', score: 79 },
    ],
  },
];

function useTypingDemo() {
  const [demo, setDemo] = useState(0);
  const [typed, setTyped] = useState('');
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const query = DEMOS[demo].query;
    if (reduced) {
      setTyped(query);
      setShowResults(true);
      const t = setTimeout(() => setDemo((d) => (d + 1) % DEMOS.length), 6000);
      return () => clearTimeout(t);
    }
    let i = 0;
    setTyped('');
    setShowResults(false);
    const timers: ReturnType<typeof setTimeout>[] = [];
    const type = () => {
      i++;
      setTyped(query.slice(0, i));
      if (i < query.length) timers.push(setTimeout(type, 55 + Math.random() * 60));
      else {
        timers.push(setTimeout(() => setShowResults(true), 350));
        timers.push(setTimeout(() => setDemo((d) => (d + 1) % DEMOS.length), 4800));
      }
    };
    timers.push(setTimeout(type, 600));
    return () => timers.forEach(clearTimeout);
  }, [demo]);

  return { current: DEMOS[demo], typed, showResults, index: demo };
}

function SearchDemo() {
  const { current, typed, showResults, index } = useTypingDemo();
  return (
    <div className="lp-demo" aria-hidden="true">
      <div className="lp-demo-bar">
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
        <span className="lp-demo-path">GET /search?q={encodeURIComponent(typed).replace(/%20/g, '+')}</span>
      </div>
      <div className="lp-demo-body">
        <div className="lp-demo-input">
          <span className="lp-demo-icon">⌕</span>
          <span>{typed}</span>
          <span className="lp-caret" />
          <span className="lp-demo-site">{current.site}</span>
        </div>
        <div className="lp-demo-meta">
          {showResults ? `${current.results.length} resultados · ordenados por relevancia` : 'buscando…'}
        </div>
        <div className="lp-demo-results" key={index}>
          {current.results.map((r, i) => (
            <div
              key={r.url}
              className={`lp-result${showResults ? ' in' : ''}`}
              style={{ transitionDelay: `${i * 110}ms` }}
            >
              <div className="lp-result-top">
                <b>{r.title}</b>
                <span className="lp-score">
                  <span style={{ width: `${r.score}%` }} />
                </span>
              </div>
              <span className="lp-result-url">{r.url}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---- Diagrama del recorrido (home → páginas → subpáginas) ----
function CrawlDiagram() {
  return (
    <svg className="lp-crawl" viewBox="0 0 440 210" role="img" aria-label="El sistema recorre la página de inicio y las páginas enlazadas, nivel por nivel">
      <g className="lp-edges">
        <path d="M250 38 L160 105" />
        <path d="M250 38 L340 105" />
        <path d="M160 105 L115 172" />
        <path d="M160 105 L205 172" />
        <path d="M340 105 L295 172" />
        <path d="M340 105 L385 172" />
      </g>
      <g className="lp-levels">
        <text x="4" y="42">nivel 1</text>
        <text x="4" y="109">nivel 2</text>
        <text x="4" y="176">nivel 3</text>
      </g>
      {[
        { x: 250, y: 38, label: 'inicio', d: 0 },
        { x: 160, y: 105, label: 'página 1', d: 1 },
        { x: 340, y: 105, label: 'página 2', d: 1 },
        { x: 115, y: 172, label: 'página 3', d: 2 },
        { x: 205, y: 172, label: 'página 4', d: 2 },
        { x: 295, y: 172, label: 'página 5', d: 2 },
        { x: 385, y: 172, label: 'página 6', d: 2 },
      ].map((n) => (
        <g key={n.label} className="lp-node" style={{ animationDelay: `${n.d * 0.8}s` }}>
          <rect x={n.x - 36} y={n.y - 14} width="72" height="28" rx="7" />
          <text x={n.x} y={n.y + 4}>
            {n.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

const STEPS = [
  {
    n: '01',
    title: 'Pedí tu sitio',
    text: 'Creás tu cuenta y le escribís al equipo por el chat: qué sitio querés tener y qué información te interesa de cada página.',
  },
  {
    n: '02',
    title: 'Lo configuramos por vos',
    text: 'Un administrador carga el sitio en tu cuenta y define qué guardar, hasta dónde recorrerlo y cada cuánto revisarlo. No tenés que tocar nada técnico.',
  },
  {
    n: '03',
    title: 'Se actualiza solo y buscás',
    text: 'El sistema recorre el sitio nivel por nivel, guarda su contenido y lo mantiene al día. Vos buscás al instante entre todos tus sitios, ordenado por relevancia.',
  },
];

const FEATURES = [
  { icon: '↻', title: 'Siempre actualizado', text: 'Cada sitio se revisa solo con la frecuencia configurada: cada hora, por día o por semana.' },
  { icon: '▤', title: 'Historial de revisiones', text: 'Cada recorrido queda guardado. Podés volver a cualquier revisión y ver qué contenido tenía el sitio.' },
  { icon: '⌕', title: 'Búsqueda por relevancia', text: 'Resultados ordenados según qué tan bien coinciden con lo que escribiste, aunque estén en sitios distintos.' },
  { icon: '⚿', title: 'Tu clave de acceso', text: 'Generás una clave para usar el buscador desde tu propia página web o desde otra aplicación.' },
  { icon: '✉', title: 'Pedidos por chat', text: 'Pedile al equipo que cargue un sitio nuevo o que ajuste uno que ya tenés, y recibí la respuesta en tiempo real.' },
  { icon: 'G', title: 'Entrás con Google', text: 'Sin contraseñas nuevas: usás tu cuenta de Google de forma segura con inicio de sesión único.' },
];

const FAQ = [
  {
    q: '¿Cómo agrego un sitio a mi cuenta?',
    a: 'Creás tu cuenta, entrás a "Mensajes" y le contás al equipo qué sitio querés y qué información te interesa (por ejemplo, el título y el precio de cada producto). Un administrador lo carga en tu cuenta y te avisa por el mismo chat.',
  },
  {
    q: '¿Necesito saber programar?',
    a: 'No. La configuración de cada sitio la hace un administrador. Vos solo contás qué necesitás y después buscás escribiendo lo que querés encontrar.',
  },
  {
    q: '¿Qué sitios puedo pedir?',
    a: 'Cualquier sitio web público: blogs, tiendas, documentación, portales corporativos. Algunos sitios grandes bloquean a los programas que leen páginas; en ese caso el equipo te avisa.',
  },
  {
    q: '¿Cada cuánto se actualiza la información?',
    a: 'Cada sitio tiene su propia frecuencia de revisión, que se define al configurarlo. Si necesitás que se revise más o menos seguido, pedíselo al equipo por el chat.',
  },
]

export function Landing({ onLogin, onSignup }: LandingProps) {
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap lp-nav-inner">
          <a href="#inicio" className="brand lp-brand">
            <div className="brand-mark">&lt;/&gt;</div>
            <div className="brand-text">
              <b>Search Service</b>
              <span>tus sitios, en un buscador</span>
            </div>
          </a>
          <nav className="lp-links">
            <a href="#como-funciona">Cómo funciona</a>
            <a href="#funciones">Funciones</a>
            <a href="#preguntas">Preguntas</a>
          </nav>
          <div className="lp-nav-actions">
            <button className="btn btn-ghost" onClick={onLogin}>
              Iniciar sesión
            </button>
            <button className="btn btn-primary" onClick={onSignup}>
              Crear cuenta
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* ---------- Hero ---------- */}
        <section className="lp-hero" id="inicio">
          <div className="lp-grid-bg" aria-hidden="true" />
          <div className="lp-wrap lp-hero-inner">
            <div className="lp-hero-copy">
              <span className="lp-eyebrow">
                <span className="lp-pulse" /> crawler + buscador
              </span>
              <h1>
                El buscador que <span className="lp-accent">tus sitios</span> no tienen.
              </h1>
              <p className="lp-lead">
                Muchos sitios tienen información valiosa pero un buscador pobre. Contanos cuáles te interesan: nuestro
                equipo los configura en tu cuenta y el sistema los recorre solo, guarda su contenido y te deja encontrar
                cualquier cosa en segundos.
              </p>
              <div className="lp-cta">
                <button className="btn btn-primary lp-btn-lg" onClick={onSignup}>
                  <GoogleIcon /> Crear cuenta con Google
                </button>
                <button className="btn lp-btn-lg" onClick={onLogin}>
                  Ya tengo cuenta →
                </button>
              </div>
              <ul className="lp-checks">
                <li>Sin contraseñas nuevas</li>
                <li>Configurado por el equipo</li>
                <li>Revisión automática</li>
              </ul>
            </div>
            <SearchDemo />
          </div>
        </section>

        {/* ---------- Franja ---------- */}
        <section className="lp-strip">
          <div className="lp-wrap lp-strip-inner">
            <div>
              <b>1 · Pedís</b>
              <span>el sitio al equipo por chat</span>
            </div>
            <div>
              <b>2 · Configuramos</b>
              <span>qué guardar y cada cuánto</span>
            </div>
            <div>
              <b>3 · Se actualiza</b>
              <span>solo, recorriendo sus páginas</span>
            </div>
            <div>
              <b>4 · Encontrás</b>
              <span>lo que buscás, por relevancia</span>
            </div>
          </div>
        </section>

        {/* ---------- Cómo funciona ---------- */}
        <section className="lp-section" id="como-funciona">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-kicker">// cómo funciona</span>
              <h2>Vos pedís el sitio, nosotros lo dejamos listo para buscar</h2>
            </div>
            <div className="lp-how">
              <div className="lp-steps">
                {STEPS.map((s) => (
                  <div key={s.n} className="lp-step">
                    <span className="lp-step-n">{s.n}</span>
                    <div>
                      <h3>{s.title}</h3>
                      <p>{s.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="lp-panel lp-crawl-panel">
                <div className="lp-panel-title">
                  <span>Recorrido de un sitio</span>
                  <span className="badge">hasta dónde recorrer: 3</span>
                </div>
                <CrawlDiagram />
                <p className="lp-panel-note">
                  La profundidad se define al configurar el sitio: con 2 se revisan la página de inicio y las páginas a las
                  que lleva; con 3, un paso más.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Funciones ---------- */}
        <section className="lp-section lp-alt" id="funciones">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-kicker">// funciones</span>
              <h2>Todo lo que necesitás para encontrar información</h2>
            </div>
            <div className="lp-features">
              {FEATURES.map((f) => (
                <div key={f.title} className="lp-feature">
                  <span className="lp-feature-icon">{f.icon}</span>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Preguntas ---------- */}
        <section className="lp-section" id="preguntas">
          <div className="lp-wrap lp-faq-wrap">
            <div className="lp-head">
              <span className="lp-kicker">// preguntas frecuentes</span>
              <h2>Lo que suelen preguntarnos</h2>
            </div>
            <div className="lp-faq">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- CTA final ---------- */}
        <section className="lp-section">
          <div className="lp-wrap">
            <div className="lp-final">
              <div>
                <h2>Creá tu cuenta y pedinos tu primer sitio</h2>
                <p>Entrás con Google en segundos y le contás al equipo por chat qué sitio querés tener en tu cuenta.</p>
              </div>
              <div className="lp-cta">
                <button className="btn btn-primary lp-btn-lg" onClick={onSignup}>
                  Crear cuenta
                </button>
                <button className="btn lp-btn-lg" onClick={onLogin}>
                  Iniciar sesión
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-inner">
          <div className="brand">
            <div className="brand-mark">&lt;/&gt;</div>
            <div className="brand-text">
              <b>Search Service</b>
              <span>tus sitios, en un buscador</span>
            </div>
          </div>
          <span>© {new Date().getFullYear()} Search Service · Crawler y búsqueda con microservicios</span>
        </div>
      </footer>
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
