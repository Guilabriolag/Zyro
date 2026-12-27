export interface ExportHtmlResult {
  ok: boolean;
  message: string;
}

/**
 * Fetches the currently served standalone production HTML (dist/index.html)
 * and triggers a clean browser download as `index.html` ready for GitHub Pages.
 */
export async function downloadStandaloneHtml(): Promise<ExportHtmlResult> {
  try {
    const res = await fetch(window.location.href, { cache: 'no-store' });
    if (!res.ok) {
      return {
        ok: false,
        message: 'Não foi possível ler o HTML servido. Rode `npm run build` e use o arquivo `dist/index.html`.',
      };
    }

    const html = await res.text();
    const isDevHtml =
      /<script[^>]+src=["'][^"']*\.tsx["']/i.test(html) ||
      /<script[^>]+src=["'][^"']*@vite\/client["']/i.test(html);

    if (isDevHtml) {
      return {
        ok: false,
        message:
          'Você está rodando em modo de desenvolvimento (vite dev). Para gerar o HTML único de produção, execute `npm run build` e publique o arquivo `dist/index.html`.',
      };
    }

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);

    return {
      ok: true,
      message:
        '✅ Download do `index.html` pronto concluído! Agora é só enviar este arquivo para `toys/kids/esc-esc/index.html` no seu GitHub.',
    };
  } catch {
    return {
      ok: false,
      message:
        'Download bloqueado neste contexto (ex: file://). Use o arquivo `dist/index.html` gerado por `npm run build`.',
    };
  }
}
