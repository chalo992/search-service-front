'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/contexts/ToastContext';
import { useSites } from '@/contexts/SitesContext';
import { createSite, getAdminAccounts, previewSite, updateSite } from '@/lib/api';
import { useAccount } from '@/contexts/AccountContext';
import { CUSTOM_FREQUENCY_LABEL, FREQUENCY_PRESETS } from '@/lib/frequency';
import type { AdminAccount, PreviewResult, Site } from '@/types/site';
import { DocumentCard } from '@/components/DocumentCard';

const DEFAULT_EXTRACTOR = `function extract(request, response) {
  let $ = cheerio.load(response.body);
  return [{
    name: $('title').text(),
    url: request.url,
    description: $('meta[name="description"]').attr('content') || $('p').first().text()
  }];
}`;

const DEFAULT_RESOLVER = `function pageResolver(request, response) {
  let $ = cheerio.load(response.body);
  let links = [];
  $('a').each(function () {
    links.push(this.attribs.href);
  });
  return links;
}`;

interface SiteFormProps {
  site?: Site; // si viene, el formulario edita en vez de crear
  defaultOwner?: string; // usuario preseleccionado al crear (ej. desde la lista de usuarios)
}

export function SiteForm({ site, defaultOwner }: SiteFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { refresh } = useSites();
  const { account: me } = useAccount();
  const isEditing = Boolean(site);

  // El admin elige a qué usuario le asigna el sitio
  const [owner, setOwner] = useState(site?.owner ?? defaultOwner ?? '');
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  useEffect(() => {
    getAdminAccounts({ limit: 100 })
      .then((res) => setAccounts(res.items.filter((a) => !a.disabled || a._id === site?.owner)))
      .catch(() => setAccounts([]));
  }, [site?.owner]);

  const initialPreset = site
    ? FREQUENCY_PRESETS.find((f) => f.minutes === site.frequency)
    : FREQUENCY_PRESETS[1];

  const [name, setName] = useState(site?.name ?? '');
  const [url, setUrl] = useState(site?.url ?? '');
  const [depth, setDepth] = useState(site?.depth ?? 2);
  const [frequencyLabel, setFrequencyLabel] = useState(
    initialPreset ? initialPreset.label : CUSTOM_FREQUENCY_LABEL,
  );
  const [customMinutes, setCustomMinutes] = useState(site?.frequency ?? 360);
  const [extractorScript, setExtractorScript] = useState(site?.extractorScript ?? DEFAULT_EXTRACTOR);
  const [resolverEnabled, setResolverEnabled] = useState(Boolean(site?.pageResolverScript));
  const [pageResolverScript, setPageResolverScript] = useState(
    site?.pageResolverScript ?? DEFAULT_RESOLVER,
  );
  const [active, setActive] = useState(site?.active ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);

  async function handlePreview() {
    const target = (previewUrl || url).trim();
    if (!target) {
      showToast('Primero escribí la dirección del sitio que querés probar', 'error');
      return;
    }
    setPreviewing(true);
    setPreview(null);
    try {
      setPreview(
        await previewSite({
          url: target,
          extractorScript,
          pageResolverScript: resolverEnabled ? pageResolverScript : undefined,
        }),
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo hacer la prueba', 'error');
    } finally {
      setPreviewing(false);
    }
  }


  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !url.trim()) {
      showToast('Completá el nombre y la dirección del sitio', 'error');
      return;
    }
    if (!owner) {
      showToast('Elegí a qué usuario se le asigna el sitio', 'error');
      return;
    }

    const preset = FREQUENCY_PRESETS.find((f) => f.label === frequencyLabel);
    const frequency = preset && preset.minutes !== null ? preset.minutes : Number(customMinutes);

    const payload = {
      name: name.trim(),
      url: url.trim(),
      depth: Number(depth),
      frequency,
      extractorScript,
      pageResolverScript: resolverEnabled ? pageResolverScript : '',
      active,
      owner,
    };

    setSubmitting(true);
    try {
      let saved: Site;
      if (isEditing && site) {
        saved = await updateSite(site._id, payload);
        showToast('Sitio actualizado');
      } else {
        saved = await createSite(payload);
        showToast('Sitio guardado: la primera revisión arranca ahora');
      }
      await refresh({ silent: true });
      router.push(`/sites/${saved._id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar el sitio', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="view active">
      <div className="breadcrumb">
        <span onClick={() => router.push('/admin/sites')} style={{ cursor: 'pointer' }}>
          Todos los sitios
        </span>{' '}
        {isEditing && site && (
          <>
            /{' '}
            <span onClick={() => router.push(`/sites/${site._id}`)} style={{ cursor: 'pointer' }}>
              {site.name}
            </span>{' '}
          </>
        )}
        / <b>{isEditing ? `Editar · ${site?.name}` : 'Nuevo sitio'}</b>
      </div>
      <div className="page-head">
        <div>
          <h1>{isEditing ? 'Editar sitio' : 'Registrar nuevo sitio'}</h1>
          <p>Cargá el sitio web que el sistema va a revisar, cada cuánto hacerlo y qué información guardar.</p>
        </div>
      </div>

      <form className="card" onSubmit={handleSubmit}>
        <div className="section-title">Usuario asignado</div>
        <div className="field">
          <label>¿A qué usuario le pertenece este sitio?</label>
          <select value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">— Elegí un usuario —</option>
            {accounts.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name || '(sin nombre)'} · {a.email || 'sin email'}
                {a._id === me?.id ? ' (vos)' : ''}
                {a.role === 'admin' ? ' · admin' : ''}
              </option>
            ))}
          </select>
          <div className="hint">
            Esta persona va a ver el sitio en su cuenta y va a poder buscar en su contenido.
            {isEditing && ' Si elegís a otra persona, el sitio pasa a su cuenta.'}
          </div>
        </div>

        <div className="section-title">Datos del sitio</div>
        <div className="grid2">
          <div className="field">
            <label>Nombre del sitio</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Blog de recetas"
            />
          </div>
          <div className="field">
            <label>Dirección web (URL)</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.ejemplo.com/"
            />
          </div>
          <div className="field">
            <label>¿Hasta dónde recorrer?</label>
            <input
              type="number"
              min={1}
              max={6}
              value={depth}
              onChange={(e) => setDepth(Number(e.target.value))}
            />
            <div className="hint">
              Cuántos clics de distancia desde la página de inicio. 1 = solo la página de inicio. 2 = la de inicio y las
              páginas a las que lleva. 3 = un paso más. Más alto = más contenido, pero tarda más.
            </div>
          </div>
          <div className="field">
            <label>¿Cada cuánto revisarlo?</label>
            <select value={frequencyLabel} onChange={(e) => setFrequencyLabel(e.target.value)}>
              {FREQUENCY_PRESETS.map((f) => (
                <option key={f.label} value={f.label}>
                  {f.label}
                </option>
              ))}
            </select>
            {frequencyLabel === CUSTOM_FREQUENCY_LABEL && (
              <input
                type="number"
                min={1}
                style={{ marginTop: 8 }}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(Number(e.target.value))}
                placeholder="Cantidad de minutos"
              />
            )}
          </div>
        </div>

        <div className="section-title">
          Qué información guardar de cada página <span className="badge">obligatorio</span>
        </div>
        <div className="hint" style={{ marginBottom: 10 }}>
          Es un pequeño código (JavaScript) que lee cada página y devuelve los datos a guardar: por ejemplo el título y
          una descripción. El ejemplo que viene cargado ya sirve para la mayoría de los sitios. Cada sitio puede guardar
          datos distintos (precio, autor, fecha…).
        </div>
        <div className="code-toolbar">
          <span>Código · qué información guardar</span>
          <div className="dot-row">
            <div className="dot"></div>
            <div className="dot"></div>
            <div className="dot"></div>
          </div>
        </div>
        <textarea
          rows={8}
          value={extractorScript}
          onChange={(e) => setExtractorScript(e.target.value)}
        />
        <div className="toggle-row" onClick={() => setResolverEnabled((v) => !v)}>
          <div className="l">
            <b>Elegir qué enlaces seguir (avanzado)</b>
            <p>
              Si lo dejás apagado, el sistema sigue todos los enlaces de cada página. Activalo para indicar con código
              cuáles seguir; por ejemplo, solo los artículos y no las páginas de ayuda.
            </p>
          </div>
          <div className={`switch${resolverEnabled ? ' on' : ''}`}></div>
        </div>
        {resolverEnabled && (
          <div>
            <div className="code-toolbar">
              <span>
                Código · qué enlaces seguir{' '}
                <span className="badge optional" style={{ marginLeft: 6 }}>
                  opcional
                </span>
              </span>
            </div>
            <textarea
              rows={6}
              value={pageResolverScript}
              onChange={(e) => setPageResolverScript(e.target.value)}
            />
          </div>
        )}
        <div className="section-title">Probar antes de guardar</div>
        <div className="hint" style={{ marginBottom: 10 }}>
          Revisa una sola página con la configuración de arriba y te muestra qué información se guardaría y qué enlaces
          se seguirían. No guarda nada.
        </div>
        <div className="apikey-row">
          <input
            type="url"
            value={previewUrl}
            onChange={(e) => setPreviewUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handlePreview();
              }
            }}
            placeholder={url || 'Dirección de la página a probar (si la dejás vacía, se usa la del sitio)'}
          />
          <button type="button" className="btn" onClick={handlePreview} disabled={previewing}>
            {previewing ? 'Probando…' : '▶ Probar'}
          </button>
        </div>
        {preview && (
          <div className="preview-box">
            {preview.error ? (
              <div className="alert-text">✕ {preview.error}</div>
            ) : (
              <div className="preview-summary">
                {(preview.status ?? 0) >= 200 && (preview.status ?? 0) < 300 ? '✓ La página respondió bien' : `La página respondió con código ${preview.status}`} ·{' '}
                {preview.documents.length} {preview.documents.length === 1 ? 'contenido' : 'contenidos'} para guardar ·{' '}
                {preview.links.length} {preview.links.length === 1 ? 'enlace' : 'enlaces'} para seguir
              </div>
            )}
            {preview.documents.map((d, i) => (
              <DocumentCard key={i} doc={d} />
            ))}
            {preview.links.length > 0 && (
              <details>
                <summary>Enlaces que se seguirían ({preview.links.length})</summary>
                <ul className="link-list">
                  {preview.links.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}

        <div className="toggle-row" style={{ marginTop: 18 }} onClick={() => setActive((v) => !v)}>
          <div className="l">
            <b>Sitio activo</b>
            <p>Si lo apagás, el sitio queda pausado y no se revisa hasta que lo vuelvas a activar.</p>
          </div>
          <div className={`switch${active ? ' on' : ''}`}></div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => router.push(isEditing && site ? `/sites/${site._id}` : '/admin/sites')}
          >
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Guardando…' : '✓ Guardar sitio'}
          </button>
        </div>
      </form>
    </div>
  );
}
