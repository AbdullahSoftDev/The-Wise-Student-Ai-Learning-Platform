
import React, { useEffect, useRef } from 'react';
import mermaid from 'mermaid';

// Specialized component to handle mermaid rendering safely
const Mermaid: React.FC<{ chart: string }> = ({ chart }) => {
  const ref = useRef<HTMLDivElement>(null);
  const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      securityLevel: 'loose',
      fontFamily: 'Inter, sans-serif',
      themeVariables: {
        primaryColor: '#0891b2',
        primaryTextColor: '#fff',
        primaryBorderColor: '#0e7490',
        lineColor: '#1e293b',
        secondaryColor: '#1e293b',
        tertiaryColor: '#0f172a',
      }
    });

    const render = async () => {
      if (ref.current && chart) {
        try {
          // Clear previous content
          ref.current.innerHTML = '';
          
          // SANITIZATION: Handle common LLM Mermaid syntax errors
          // Wrap unquoted labels containing brackets in quotes to prevent parse errors
          let sanitizedChart = chart;
          
          // 1. Fix unquoted labels with brackets in square brackets: A[Text [Sub]] -> A["Text [Sub]"]
          sanitizedChart = sanitizedChart.replace(/(\w+)\s*\[([^"\]\n]*?\[[^"\]\n]*?)\]/g, '$1["$2"]');
          
          // 2. Fix unquoted labels with brackets in braces: A{Text [Sub]} -> A{"Text [Sub]"}
          sanitizedChart = sanitizedChart.replace(/(\w+)\s*\{([^"\}\n]*?\[[^"\}\n]*?)\}/g, '$1{"$2"}');
          
          // 3. Fix unquoted labels with other special characters commonly used by LLMs
          // (Can add more patterns here if needed)

          const { svg } = await mermaid.render(id, sanitizedChart);
          if (ref.current) {
            ref.current.innerHTML = svg;
          }
        } catch (e) {
          console.error("Mermaid render error:", e);
          if (ref.current) {
            ref.current.innerHTML = `
              <div class="bg-red-900/10 border border-red-500/20 p-4 rounded-xl text-center">
                <p class="text-red-400 text-xs font-black uppercase mb-2">Diagram Syntax Fault</p>
                <code class="text-[10px] text-gray-500 block break-all font-mono">${(e as Error).message}</code>
              </div>
            `;
          }
        }
      }
    };

    render();
  }, [chart, id]);

  return (
    <div className="bg-black/40 border border-gray-800 rounded-3xl p-6 my-8 overflow-hidden shadow-2xl flex justify-center">
      <div ref={ref} className="w-full max-w-full overflow-x-auto flex justify-center"></div>
    </div>
  );
};

export const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  const renderText = (text: string) => {
    let parts: (string | React.ReactNode)[] = [text];

    // Handle bold: **text** -> <strong>text</strong>
    parts = parts.flatMap((part) => {
      if (typeof part !== 'string') return part;
      const subParts = part.split(/(\*\*.*?\*\*)/g);
      return subParts.map((sub, i) => {
        if (sub.startsWith('**') && sub.endsWith('**')) {
          return <strong key={i} className="font-black text-white brightness-125">{sub.slice(2, -2)}</strong>;
        }
        return sub;
      });
    });

    // Handle inline code: `text` -> <code class="bg-gray-800 px-1 rounded">text</code>
    parts = parts.flatMap((part) => {
      if (typeof part !== 'string') return part;
      const subParts = part.split(/(`.*?`)/g);
      return subParts.map((sub, i) => {
        if (sub.startsWith('`') && sub.endsWith('`')) {
          return <code key={i} className="bg-gray-800/80 text-cyan-300 px-1.5 py-0.5 rounded font-mono text-[0.9em]">{sub.slice(1, -1)}</code>;
        }
        return sub;
      });
    });

    return parts;
  };

  // Complex splitting to separate Mermaid blocks from other content
  const blocks = content.split(/(```mermaid[\s\S]*?```)/g);

  return (
    <div className="space-y-4 font-sans text-gray-300 leading-relaxed text-sm md:text-base">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```mermaid')) {
          const chart = block.replace('```mermaid', '').replace('```', '').trim();
          return <Mermaid key={bIdx} chart={chart} />;
        }

        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-4">
            {lines.map((line, idx) => {
              const cleanLine = line.trim();
              if (cleanLine.startsWith('##')) {
                return <h3 key={idx} className="text-xl font-black text-white mt-8 mb-4 border-b border-gray-800 pb-2 uppercase tracking-tight">{renderText(cleanLine.replace('##', '').trim())}</h3>;
              }
              if (cleanLine.startsWith('###')) {
                return <h4 key={idx} className="text-lg font-bold text-cyan-400 mt-6 mb-2">{renderText(cleanLine.replace('###', '').trim())}</h4>;
              }
              if (cleanLine.startsWith('-') || cleanLine.startsWith('*')) {
                return (
                  <div key={idx} className="flex gap-3 pl-2 my-2">
                    <span className="text-cyan-500 font-bold">•</span>
                    <span className="flex-1">{renderText(cleanLine.slice(1).trim())}</span>
                  </div>
                );
              }
              if (cleanLine === '') return <div key={idx} className="h-2" />;
              
              return <p key={idx} className="mb-2">{renderText(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};

export default MarkdownRenderer;
