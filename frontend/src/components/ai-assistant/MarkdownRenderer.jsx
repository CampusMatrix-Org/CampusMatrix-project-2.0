import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

function MarkdownRenderer({ content }) {
  if (!content) return null;

  return (
    <div className="ai-markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { strict: false }]]}
        components={{
          table: ({ children }) => (
            <div className="ai-table-wrapper">
              <table className="ai-md-table">{children}</table>
            </div>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="ai-md-link"
            >
              {children}
            </a>
          ),
          pre: ({ children }) => (
            <div className="ai-code-block-wrap">
              <pre className="ai-code-block">{children}</pre>
            </div>
          ),
          code: ({ className, children, ...props }) => {
            const isBlock = Boolean(className);
            if (isBlock) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code className="ai-inline-code" {...props}>
                {children}
              </code>
            );
          }
        }}
      >
        {String(content)}
      </ReactMarkdown>
    </div>
  );
}

export default MarkdownRenderer;
