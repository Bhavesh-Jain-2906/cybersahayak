/**
 * Node 2: retrieve_knowledge
 *
 * Executes semantic vector search against cyber_law_vectors.json when legal/statutory
 * context is needed, and/or live Tavily web search when the query asks for
 * recent scam advisories, online verification, or live threat intelligence.
 */

const { retrieveLegalContext } = require('../../rag/retriever');
const { searchCyberWebIntel } = require('../../security/webSearch');

async function retrieveKnowledgeNode(state, config) {
  const needsRag = Boolean(state.intent?.needsRetrieval);
  const needsWeb = Boolean(state.intent?.needsWebSearch);

  if (needsRag && needsWeb) {
    config?.configurable?.onStage?.('Checking IT Act references & live web sources...');
  } else if (needsWeb) {
    config?.configurable?.onStage?.('Searching live web sources...');
  } else {
    config?.configurable?.onStage?.('Checking IT Act & legal references...');
  }

  const ragQuery = state.retrievalQuery || state.userMessage || '';
  const webQuery = state.webSearchQuery || state.userMessage || '';

  const ragPromise =
    needsRag && ragQuery.trim()
      ? retrieveLegalContext(ragQuery, { topK: 3, minScore: 0.12 }).catch((err) => {
          console.warn('[retrieve_knowledge] Error querying vector store:', err.message);
          return [];
        })
      : Promise.resolve([]);

  const webPromise =
    needsWeb && webQuery.trim()
      ? searchCyberWebIntel(webQuery, { maxResults: 4, timeoutMs: 7000 })
          .then((res) => (Array.isArray(res?.sources) ? res.sources : []))
          .catch((err) => {
            console.warn('[retrieve_knowledge] Error querying Tavily web search:', err.message);
            return [];
          })
      : Promise.resolve([]);

  const [retrieved, webSources] = await Promise.all([ragPromise, webPromise]);
  const nodes = [...(state.metadata?.executionNodes || []), 'retrieve_knowledge'];

  return {
    retrievedDocs: retrieved,
    webSources,
    metadata: {
      ...state.metadata,
      executionNodes: nodes,
    },
  };
}

module.exports = {
  retrieveKnowledgeNode,
};
