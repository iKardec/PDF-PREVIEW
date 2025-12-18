class PdfPreview extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.pdfData = null;
  }

  connectedCallback() {
    // Obtém o caminho do PDF do atributo 'src'
    const pdfPath = this.getAttribute('src') || '';
    const fileName = pdfPath ? pdfPath.split('/').pop() : 'Selecione um PDF';

    this.shadowRoot.innerHTML = `
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css"/>
      <style>
        :host {
          display: block;
          width: 100%;
          max-width: 400px;
          font-family: 'Outfit', sans-serif;
        }
        .pdf-card {
          background: #ffffff;
          border-radius: 12px;
          border: 1px solid #e0e0e0;
          overflow: hidden;
          transition: all 0.3s ease;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }
        .pdf-card:hover {
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
          transform: translateY(-2px);
        }
        .pdf-preview {
          position: relative;
          width: 100%;
          aspect-ratio: 3 / 4;
          background: #f5f5f5;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .pdf-preview.drag-over {
          background: #e3f2fd;
          border: 2px dashed #FF6F00;
        }
        #pdf-canvas {
          display: block;
          max-width: 100%;
          max-height: 100%;
        }
        .loading {
          position: absolute;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          color: #666;
          text-align: center;
          padding: 20px;
          cursor: pointer;
        }
        .loading i {
          font-size: 3em;
          color: #FF6F00;
        }
        .loading.animating i {
          animation: pulse 1.5s ease-in-out infinite;
        }
        .loading span { font-size: 0.9em; font-weight: 500; }
        .loading small { font-size: 0.75em; color: #999; max-width: 80%; }
        .loading.error i { color: #dc3545; animation: none; }
        .loading.hidden { display: none; }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.1); }
        }
        .pdf-info {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px;
          background: #ffffff;
          border-top: 1px solid #e0e0e0;
        }
        .pdf-details {
          display: flex;
          align-items: center;
          gap: 10px;
          flex: 1;
          min-width: 0;
        }
        .pdf-details i { font-size: 1.5em; color: #dc3545; flex-shrink: 0; }
        .pdf-name {
          font-size: 0.9em;
          font-weight: 500;
          color: #333;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .download-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 18px;
          background: #FF6F00;
          color: white;
          border-radius: 8px;
          text-decoration: none;
          font-size: 0.9em;
          font-weight: 600;
          transition: all 0.2s ease;
          flex-shrink: 0;
          border: none;
          cursor: pointer;
        }
        .download-btn:hover {
          background: #e55a00;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(255, 111, 0, 0.3);
        }
        .download-btn.disabled {
          background: #ccc;
          cursor: not-allowed;
          pointer-events: none;
        }
        .download-btn i { font-size: 1.1em; }
        #file-input { display: none; }
        @media (max-width: 500px) {
          .download-btn span { display: none; }
          .download-btn { padding: 10px 14px; }
        }
      </style>

      <div class="pdf-card">
        <div class="pdf-preview" id="preview-container">
          <canvas id="pdf-canvas"></canvas>
          <div class="loading" id="drop-zone">
            <i class="fa-solid fa-file-pdf"></i>
            <span>Clique ou arraste um PDF</span>
            <small>Compatível com qualquer arquivo .pdf</small>
          </div>
          <input type="file" id="file-input" accept=".pdf,application/pdf" />
        </div>
        
        <div class="pdf-info">
          <div class="pdf-details">
            <i class="fa-solid fa-file-pdf"></i>
            <span class="pdf-name" id="pdf-name" title="${fileName}">${fileName}</span>
          </div>
          
          <a id="download-btn" class="download-btn disabled">
            <i class="fa-solid fa-download"></i>
            <span>Baixar</span>
          </a>
        </div>
      </div>
    `;

    this.setupEventListeners();
    
    // CASO O "SRC" JÁ DEFINA ALGUM PDF ELE TENTA CARREGAR 
    if (pdfPath) {
      this.tryLoadFromUrl(pdfPath);
    }
  }

  setupEventListeners() {
    const dropZone = this.shadowRoot.getElementById('drop-zone');
    const fileInput = this.shadowRoot.getElementById('file-input');
    const previewContainer = this.shadowRoot.getElementById('preview-container');

    // SELECIONAR ARQUIVO
    dropZone.addEventListener('click', () => fileInput.click());

    // SELECIONAR ARQUIVO 2
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file && file.type === 'application/pdf') {
        this.loadPdfFromFile(file);
      }
    });

    // ARRASTAR ARQUIVO
    previewContainer.addEventListener('dragover', (e) => {
      e.preventDefault();
      previewContainer.classList.add('drag-over');
    });

    previewContainer.addEventListener('dragleave', () => {
      previewContainer.classList.remove('drag-over');
    });

    previewContainer.addEventListener('drop', (e) => {
      e.preventDefault();
      previewContainer.classList.remove('drag-over');
      
      const file = e.dataTransfer.files[0];
      if (file && file.type === 'application/pdf') {
        this.loadPdfFromFile(file);
      }
    });
  }

  // FUNÇÃO PARA CONTINUAR TENTANDO CARREGAR O PDF POR URL
  async tryLoadFromUrl(pdfPath) {
    const loadingEl = this.shadowRoot.querySelector('.loading');
    loadingEl.innerHTML = `
      <i class="fa-solid fa-file-pdf"></i>
      <span>Carregando documento...</span>
    `;
    loadingEl.classList.add('animating');

    try {
      // FUNÇÃO PARA CONTINUAR TENTANDO CARREGAR O PDF POR URL (FETCH)
      const response = await fetch(pdfPath);
      if (!response.ok) throw new Error('Arquivo não encontrado');
      
      const arrayBuffer = await response.arrayBuffer();
      this.pdfData = { data: arrayBuffer };
      
      // BOTÃO DE DOWNLAOD
      const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      this.updateDownloadButton(url, pdfPath.split('/').pop());
      
      await this.renderPdfPreview();
      
    } catch (error) {
      console.warn('Não foi possível carregar via URL:', error.message);

      loadingEl.classList.remove('animating');
      loadingEl.innerHTML = `
        <i class="fa-solid fa-file-pdf"></i>
        <span>Clique ou arraste um PDF</span>
        <small>Arquivo local não detectado via URL</small>
      `;
    }
  }

  async loadPdfFromFile(file) {
    const loadingEl = this.shadowRoot.querySelector('.loading');
    const pdfNameEl = this.shadowRoot.getElementById('pdf-name');
    
    loadingEl.innerHTML = `
      <i class="fa-solid fa-file-pdf"></i>
      <span>Carregando documento...</span>
    `;
    loadingEl.classList.add('animating');
    loadingEl.classList.remove('hidden');

    try {
      const arrayBuffer = await file.arrayBuffer();
      this.pdfData = { data: arrayBuffer };
      
      pdfNameEl.textContent = file.name;
      pdfNameEl.title = file.name;
      
      //ATUALIZA O BOTÃO DE DOWNLOAD
      const url = URL.createObjectURL(file);
      this.updateDownloadButton(url, file.name);
      
      await this.renderPdfPreview();
      
    } catch (error) {
      console.error('Erro ao carregar arquivo:', error);
      loadingEl.classList.remove('animating');
      loadingEl.classList.add('error');
      loadingEl.innerHTML = `
        <i class="fa-solid fa-triangle-exclamation"></i>
        <span>Erro ao carregar</span>
        <small>${error.message}</small>
      `;
    }
  }

  updateDownloadButton(url, fileName) {
    const downloadBtn = this.shadowRoot.getElementById('download-btn');
    downloadBtn.href = url;
    downloadBtn.download = fileName;
    downloadBtn.classList.remove('disabled');
  }

  async renderPdfPreview() {
    const canvas = this.shadowRoot.getElementById('pdf-canvas');
    const loadingEl = this.shadowRoot.querySelector('.loading');
    const previewContainer = this.shadowRoot.getElementById('preview-container');

    try {
      if (typeof pdfjsLib === 'undefined') {
        throw new Error('PDF.js não está carregado. Adicione o script no HTML principal.');
      }

      pdfjsLib.GlobalWorkerOptions.workerSrc = 
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

      const loadingTask = pdfjsLib.getDocument(this.pdfData);
      const pdf = await loadingTask.promise;

      // PRIMEIRA PAGINA
      const page = await pdf.getPage(1);

      // MANTÉM TUDO NO MESMO ASPECT RATIO DO CONTAINER DO WC
      const containerWidth = previewContainer.clientWidth;
      const containerHeight = previewContainer.clientHeight;

      // MANTEM A ESCALA DO ASPECT RATIO
      const defaultViewport = page.getViewport({ scale: 1 });
      const scaleX = containerWidth / defaultViewport.width;
      const scaleY = containerHeight / defaultViewport.height;
      const scale = Math.min(scaleX, scaleY);

      const viewport = page.getViewport({ scale });

      // AJUSTA O TAMANHO DO CANVAS (acaba não precisando mexer em @media ou <page> nesse caso)
      const context = canvas.getContext('2d');
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      // FAZ O RENDER DO CANVAS
      const renderContext = {
        canvasContext: context,
        viewport: viewport
      };

      await page.render(renderContext).promise;

      loadingEl.classList.add('hidden');
      loadingEl.classList.remove('animating');

    } catch (error) {
      console.error('Erro ao renderizar PDF:', error);
      
      loadingEl.classList.remove('animating');
      loadingEl.classList.add('error');
      loadingEl.innerHTML = `
        <i class="fa-solid fa-triangle-exclamation"></i>
        <span>Erro ao renderizar</span>
        <small>${error.message}</small>
      `;
    }
  }
}

customElements.define('pdf-preview', PdfPreview);

// O sample.pdf NA PASTA /ARCH É OPCIONAL!
// SÓ VAI FUNCIONAR A LEITURA DO PDF NA PASTA CASO O WC SEJA ABERTO EM ALGUM SERVIDOR, PODE SER NODE OU QUALQUER OUTRO
// NO CASO DE ABRIR O WC DIRETO PELO NAVEGADOR, SÓ FUNCIONA COM ARQUIVO LOCAL SENDO PUXADO, MAS CONFIGUREI O WC PRA NATIVAMENTE SEMPRE TENTAR PEGAR O PDF DA PASTA /ARCH
// QUANDO FOR USAR PARA ALGUM PROJETO, IGNORA O index.html E USA A TAG <pdf-preview src="arch/sample.pdf"></pdf-preview>, DE PRAXE, CLARO, CRIE UMA PASTA /ARCH E COLOQUE O PDF LÁ.
// COMO JÁ É DE SE IMAGINAR O .PDF QUE FOR REDIRECIONADO TEM QUE TER O NOME DE "sample.pdf", DO JEITO QUE FIZ
// COPIEI E COLEI O STYLE DIRETO NO WC PARA EVITAR PROBLEMAS DE DIRETÓRIO OU @IMPORT URL NO CSS.