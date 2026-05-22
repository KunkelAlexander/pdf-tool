/**
 * Centralized pdfjs-dist setup.
 *
 * pdf.js needs a Web Worker to do its parsing off the main thread. With
 * Vite we use the `?url` import suffix to get a URL we can hand to
 * pdf.js's `GlobalWorkerOptions.workerSrc`. This works correctly on
 * GitHub Pages because Vite rewrites the asset URL with the right base
 * path at build time.
 */
import * as pdfjsLib from 'pdfjs-dist';
// The worker is shipped as an ES module by pdfjs-dist v4. `?url` makes
// Vite emit it as a static asset and gives us the final URL.
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export { pdfjsLib };
