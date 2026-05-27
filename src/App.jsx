import { useEffect, useRef, useState } from 'react';
import { Network } from 'vis-network';

function App() {
  const visJsRef = useRef(null);
  const networkRef = useRef(null);

  const [graphData, setGraphData] = useState({ nodes: [], edges: [] });
  const [isAnimating, setIsAnimating] = useState(false);

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // ==========================================
  // GENERADOR DE GRAFOS
  // ==========================================
  const generateRandomGraph = () => {
    if (isAnimating) return;

    // 1. REACTIVAR LAS FÍSICAS para que el nuevo grafo se expanda y acomode bien
    if (networkRef.current) {
      networkRef.current.setOptions({ physics: { enabled: true } });
    }

    const numNodes = Math.floor(Math.random() * 3) + 5;
    const newNodes = [];
    const newEdges = [];

    for (let i = 0; i < numNodes; i++) {
      newNodes.push({ id: i, label: String.fromCharCode(65 + i) });
    }

    for (let i = 0; i < numNodes - 1; i++) {
      newEdges.push({
        from: i, to: i + 1,
        label: String(Math.floor(Math.random() * 15) + 1),
        id: `e_${i}_${i + 1}`
      });
    }

    const extraEdges = 3;
    for (let i = 0; i < extraEdges; i++) {
      const from = Math.floor(Math.random() * numNodes);
      let to = Math.floor(Math.random() * numNodes);
      while (to === from) to = Math.floor(Math.random() * numNodes);
      const exists = newEdges.find(e => (e.from === from && e.to === to) || (e.from === to && e.to === from));
      if (!exists) {
        newEdges.push({
          from, to,
          label: String(Math.floor(Math.random() * 15) + 1),
          id: `e_${from}_${to}`
        });
      }
    }

    const cleanEdges = newEdges.map(e => ({ ...e, color: { color: "#848484" }, width: 2, opacity: 1 }));
    setGraphData({ nodes: newNodes, edges: cleanEdges });
  };

  useEffect(() => { generateRandomGraph(); }, []);

  useEffect(() => {
    if (graphData.nodes.length === 0) return;

    const options = {
      edges: { font: { align: "top", size: 16, strokeWidth: 3 }, arrows: { to: { enabled: false } } },
      nodes: { shape: "circle", color: { background: "#97C2FC", border: "#2B7CE9" }, font: { size: 18 } },
      physics: { enabled: true, repulsion: { nodeDistance: 150 } }
    };

    // 2. LA SOLUCIÓN AL "BAILE": Ya no destruimos la red en cada paso.
    // Solo la creamos la primera vez, y luego solo actualizamos los datos visuales.
    if (!networkRef.current) {
      networkRef.current = new Network(visJsRef.current, graphData, options);
    } else {
      networkRef.current.setData(graphData);
    }
  }, [graphData]);

  const resetStyles = () => {
    return graphData.edges.map(e => ({ ...e, color: { color: "#e0e0e0" }, width: 1, opacity: 0.3 }));
  };

  // ==========================================
  // KRUSKAL ANIMADO (Rojo)
  // ==========================================
  const runKruskal = async () => {
    if (isAnimating) return;
    setIsAnimating(true);

    // 3. CONGELAR EL GRAFO apagando las físicas antes de animar
    networkRef.current.setOptions({ physics: { enabled: false } });

    let currentEdges = resetStyles();
    const parent = {};
    graphData.nodes.forEach(node => parent[node.id] = node.id);
    const find = (i) => parent[i] === i ? i : (parent[i] = find(parent[i]));
    const union = (i, j) => { const rI = find(i); const rJ = find(j); if (rI !== rJ) parent[rI] = rJ; };

    const sortedEdges = [...graphData.edges].sort((a, b) => parseInt(a.label) - parseInt(b.label));

    for (const edge of sortedEdges) {
      currentEdges = currentEdges.map(e => e.id === edge.id ? { ...e, color: { color: '#2196F3' }, width: 4, opacity: 1 } : e);
      setGraphData(prev => ({ ...prev, edges: currentEdges }));
      await sleep(600);

      const root1 = find(edge.from);
      const root2 = find(edge.to);

      if (root1 !== root2) {
        union(edge.from, edge.to);
        currentEdges = currentEdges.map(e => e.id === edge.id ? { ...e, color: { color: '#F44336' }, width: 6 } : e);
      } else {
        currentEdges = currentEdges.map(e => e.id === edge.id ? { ...e, color: { color: '#e0e0e0' }, width: 1, opacity: 0.2 } : e);
      }
      setGraphData(prev => ({ ...prev, edges: currentEdges }));
      await sleep(400);
    }
    setIsAnimating(false);
  };

  // ==========================================
  // PRIM ANIMADO (Verde)
  // ==========================================
  const runPrim = async () => {
    if (isAnimating) return;
    setIsAnimating(true);

    // CONGELAR EL GRAFO
    networkRef.current.setOptions({ physics: { enabled: false } });

    let currentEdges = resetStyles();
    const visited = new Set();
    const startNodeId = graphData.nodes[0].id;
    visited.add(startNodeId);

    while (visited.size < graphData.nodes.length) {
      let minEdge = null;
      let minWeight = Infinity;
      let nextNode = null;

      for (const edge of graphData.edges) {
        const isFromVisited = visited.has(edge.from);
        const isToVisited = visited.has(edge.to);
        if (isFromVisited !== isToVisited) {
          const weight = parseInt(edge.label);
          if (weight < minWeight) {
            minWeight = weight;
            minEdge = edge;
            nextNode = isFromVisited ? edge.to : edge.from;
          }
        }
      }

      if (!minEdge) break;

      currentEdges = currentEdges.map(e => e.id === minEdge.id ? { ...e, color: { color: '#4CAF50' }, width: 6, opacity: 1 } : e);
      visited.add(nextNode);
      setGraphData(prev => ({ ...prev, edges: currentEdges }));
      await sleep(800);
    }
    setIsAnimating(false);
  };

  // ==========================================
  // DIJKSTRA ANIMADO (Naranja)
  // ==========================================
  const runDijkstra = async () => {
    if (isAnimating) return;
    setIsAnimating(true);

    // CONGELAR EL GRAFO
    networkRef.current.setOptions({ physics: { enabled: false } });

    let currentEdges = resetStyles();
    const startNodeId = graphData.nodes[0].id;
    const distances = {};
    const previousEdge = {};
    const unvisited = new Set();

    graphData.nodes.forEach(node => {
      distances[node.id] = Infinity;
      unvisited.add(node.id);
    });
    distances[startNodeId] = 0;

    const adjList = {};
    graphData.nodes.forEach(node => adjList[node.id] = []);
    graphData.edges.forEach(edge => {
      const w = parseInt(edge.label);
      adjList[edge.from].push({ to: edge.to, weight: w, edgeId: edge.id });
      adjList[edge.to].push({ to: edge.from, weight: w, edgeId: edge.id });
    });

    while (unvisited.size > 0) {
      let currNode = null;
      let minDistance = Infinity;
      for (const nodeId of unvisited) {
        if (distances[nodeId] < minDistance) {
          minDistance = distances[nodeId];
          currNode = nodeId;
        }
      }

      if (currNode === null) break;
      unvisited.delete(currNode);

      for (const neighbor of adjList[currNode]) {
        if (unvisited.has(neighbor.to)) {
          const newDistance = distances[currNode] + neighbor.weight;
          if (newDistance < distances[neighbor.to]) {
            distances[neighbor.to] = newDistance;
            previousEdge[neighbor.to] = neighbor.edgeId;

            const pathEdges = Object.values(previousEdge);
            currentEdges = currentEdges.map(e =>
              pathEdges.includes(e.id)
                ? { ...e, color: { color: '#FF9800' }, width: 5, opacity: 1 }
                : e
            );
            setGraphData(prev => ({ ...prev, edges: currentEdges }));
            await sleep(500);
          }
        }
      }
    }
    setIsAnimating(false);
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1000px', margin: '0 auto' }}>
      <h1>Visualizador de Algoritmos de Grafos</h1>

      <div style={{ padding: '15px', backgroundColor: '#f0f4f8', borderRadius: '12px', marginBottom: '15px', display: 'flex', gap: '10px', flexWrap: 'wrap', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
        <button onClick={generateRandomGraph} disabled={isAnimating} style={btnStyle('#607D8B')}>Nuevo Grafo</button>
        <button onClick={runKruskal} disabled={isAnimating} style={btnStyle('#F44336')}>Kruskal (Paso a paso)</button>
        <button onClick={runPrim} disabled={isAnimating} style={btnStyle('#4CAF50')}>Prim (Paso a paso)</button>
        <button onClick={runDijkstra} disabled={isAnimating} style={btnStyle('#FF9800')}>Dijkstra (Paso a paso)</button>
      </div>

      {isAnimating && <p style={{ color: '#2196F3', fontWeight: 'bold' }}>⚡ Ejecutando algoritmo...</p>}

      <div ref={visJsRef} style={{ height: '550px', border: '2px solid #ddd', borderRadius: '12px', backgroundColor: '#fff' }} />
    </div>
  );
}

const btnStyle = (color) => ({
  padding: '10px 18px', cursor: 'pointer', backgroundColor: color, color: 'white',
  border: 'none', borderRadius: '6px', fontWeight: 'bold', opacity: 1, transition: '0.3s'
});

export default App;