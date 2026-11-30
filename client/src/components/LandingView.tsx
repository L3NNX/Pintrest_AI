import type { ReactNode } from 'react';

interface LandingViewProps {
  gallery: ReactNode;
  onUpload: () => void;
  onExplore: () => void;
}

const prints = [
  ['hero-a', 'morning light'],
  ['hero-b', 'green mist'],
  ['hero-c', 'along the coast'],
  ['hero-d', 'city streets'],
  ['hero-e', 'rooftops'],
];

const questions = [
  ['Do I need to be technical?', 'Hosting Atelier takes a Node server, a MongoDB database, and a Cloudflare R2 bucket. Once it is running, visitors can browse it like any gallery.'],
  ['Are images resized?', 'Atelier stores the original upload. Gallery and detail images retain their proportions.'],
  ['Who can see my uploads?', 'Published images appear in the public gallery of the Atelier instance where you uploaded them.'],
  ['Is it free?', 'You can run Atelier on your own infrastructure. Your hosting and storage providers may charge for usage.'],
];

export function LandingView({ gallery, onUpload, onExplore }: LandingViewProps) {
  return (
    <>
      <header className="site-width peach-hero">
        <div className="peach-hero-copy">
          <span className="eyebrow">A visual archive for collectors</span>
          <h1>Ideas, images, and everything <em>in between.</em></h1>
          <p>A living archive for the things that catch your eye. Pin them up, describe them, and find them again.</p>
          <a className="button button-dark" href="#how">Start collecting</a>
        </div>
        <div className="print-collage" aria-hidden="true">
          {prints.map(([image, caption], index) => (
            <figure className={'collage-print collage-print-' + (index + 1)} key={image}>
              <img src={'/peach/' + image + '.jpg'} alt="" decoding="async" />
              <figcaption>{caption}</figcaption>
            </figure>
          ))}
        </div>
      </header>

      <section id="how" className="peach-section peach-band" aria-labelledby="how-title">
        <div className="site-width">
          <div className="section-heading">
            <div><span className="eyebrow">How it works</span><h2 id="how-title">Made for the way you think.</h2></div>
            <p>Three small steps to start a visual archive.</p>
          </div>
          <div className="peach-steps">
            <article>
              <h3>Collect</h3><p>Upload an image straight to your own storage while it is fresh in your mind.</p>
              <button className="text-link" type="button" onClick={onUpload}>Start uploading</button>
            </article>
            <article>
              <h3>Describe</h3><p>Add a caption with the details you want to remember.</p>
              <a className="text-link" href="#wall">Browse the wall</a>
            </article>
            <article>
              <h3>Revisit</h3><p>Search the archive by caption or creator to find an image again.</p>
              <button className="text-link" type="button" onClick={onExplore}>Search images</button>
            </article>
          </div>
        </div>
      </section>

      <section id="wall" className="peach-section site-width" aria-labelledby="wall-title">
        <div className="section-heading">
          <div><span className="eyebrow">The wall</span><h2 id="wall-title">Everything, at its own size.</h2></div>
          <p>Each image keeps the shape you gave it.</p>
        </div>
        {gallery}
      </section>

      <section id="hosted" className="peach-section peach-band" aria-labelledby="hosted-title">
        <div className="site-width hosting-feature">
          <div>
            <span className="eyebrow">Self-hosted</span>
            <h2 id="hosted-title">A home for your visual life.</h2>
            <p>Run Atelier on your own server and keep every image on storage you control.</p>
            <dl>
              <div><dt>Storage</dt><dd>Cloudflare R2, direct uploads</dd></div>
              <div><dt>Database</dt><dd>MongoDB you own</dd></div>
              <div><dt>API</dt><dd>Express REST API</dd></div>
              <div><dt>Images</dt><dd>Stored as uploaded</dd></div>
            </dl>
            <a className="button button-dark" href="https://github.com/L3NNX/Pintrest_AI#readme">Read the setup guide</a>
          </div>
          <div className="hosting-photos" aria-hidden="true">
            <img src="/peach/host-a.jpg" loading="lazy" decoding="async" alt="" />
            <img src="/peach/host-b.jpg" loading="lazy" decoding="async" alt="" />
          </div>
        </div>
      </section>

      <section className="peach-section site-width peach-quote">
        <h2>Make a home for <em>visual life.</em></h2>
        <p>Everything you collect, in one calm place that belongs to you.</p>
        <button className="button button-dark" type="button" onClick={onUpload}>Create your archive</button>
      </section>

      <section id="faq" className="peach-section peach-band" aria-labelledby="faq-title">
        <div className="site-width peach-faq">
          <div className="section-heading">
            <div><span className="eyebrow">Questions</span><h2 id="faq-title">Before you start.</h2></div>
          </div>
          {questions.map(([question, answer]) => (
            <details key={question}><summary>{question}</summary><p>{answer}</p></details>
          ))}
        </div>
      </section>

      <div className="site-width closing-section">
        <section className="peach-cta">
          <h2>Start with one image.</h2>
          <p>The rest of the archive will follow.</p>
          <button className="button button-light" type="button" onClick={onUpload}>Get started</button>
        </section>
        <footer className="peach-footer">
          <div className="footer-columns">
            <div><a className="wordmark" href="#top">Atelier</a><p>A self-hosted visual archive.</p></div>
            <div><h3>Product</h3><a href="#wall">Gallery</a><button type="button" onClick={onUpload}>Upload</button></div>
            <div><h3>Project</h3><a href="https://github.com/L3NNX/Pintrest_AI">GitHub</a><a href="https://github.com/L3NNX/Pintrest_AI#readme">Setup guide</a></div>
            <div><h3>Info</h3><a href="#hosted">Self-hosting</a><a href="#faq">FAQ</a></div>
          </div>
          <div className="footer-note"><span>© Atelier</span><span>Cloudflare R2 · React · MongoDB · Express</span></div>
        </footer>
      </div>
    </>
  );
}
