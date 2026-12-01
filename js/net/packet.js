// A message's journey from one computer to another through a router, layer by layer.
// Going down, each layer wraps the data in its own header; going up, each layer removes it. Not every layer adds a
// header: the physical layer only turns the frame into signals, and OSI's session job lives inside the app / TLS.
// `pdu` is the name of the unit at that layer (data, segment, packet, frame, bits).
// The router only climbs to the network layer: it reads the IP address, picks the next hop, and sends it on.

export const MODELS = {
  tcpip: {
    name: 'TCP/IP (4 layers)',
    layers: [
      { name: 'Application', header: 'HTTP', pdu: 'data', what: 'Your app’s data, e.g. a web request.' },
      { name: 'Transport', header: 'TCP', pdu: 'segment', what: 'Port numbers, so it reaches the right app; numbering so nothing is lost.' },
      { name: 'Internet', header: 'IP', pdu: 'packet', what: 'Source and destination IP address, so routers can find the way.' },
      { name: 'Link', header: 'ETH', pdu: 'frame', what: 'MAC address of the next device on this cable or Wi-Fi.' },
    ],
    networkLayer: 2,
  },
  osi: {
    name: 'OSI (7 layers)',
    layers: [
      { name: 'Application', header: 'HTTP', pdu: 'data', what: 'The protocol your app speaks.' },
      { name: 'Presentation', header: 'TLS', pdu: 'data', what: 'Encryption and data format.' },
      { name: 'Session', header: null, pdu: 'data', what: 'Keeps the conversation open. No header of its own: in the Internet stack this job is done inside the app and TLS.' },
      { name: 'Transport', header: 'TCP', pdu: 'segment', what: 'Ports and reliable delivery.' },
      { name: 'Network', header: 'IP', pdu: 'packet', what: 'IP addresses and routing.' },
      { name: 'Data link', header: 'ETH', pdu: 'frame', what: 'MAC address of the next hop.' },
      { name: 'Physical', header: null, pdu: 'bits', what: 'Sends the frame as bits: electrical, light or radio signals. No header is added.' },
    ],
    networkLayer: 4,
  },
};

/**
 * Steps of the journey. Each step: { node: 'sender' | 'router' | 'receiver' | 'wire1' | 'wire2', layer, action, headers }.
 * `headers` is the stack of header names wrapped around the data at that moment (outermost last).
 * A layer without a header gives an 'encode' step going down and a 'decode' step going up, and leaves `headers` alone.
 */
export function journey(modelKey) {
  const { layers, networkLayer } = MODELS[modelKey];
  const steps = [];
  let headers = [];
  const bottom = layers.length - 1;
  const down = (node, i) => {
    if (!layers[i].header) return steps.push({ node, layer: i, action: 'encode', headers });
    headers = [...headers, layers[i].header];
    return steps.push({ node, layer: i, action: 'wrap', headers });
  };
  const up = (node, i) => {
    if (!layers[i].header) return steps.push({ node, layer: i, action: 'decode', headers });
    headers = headers.slice(0, -1);
    return steps.push({ node, layer: i, action: 'unwrap', headers });
  };
  for (let i = 0; i <= bottom; i++) down('sender', i);
  steps.push({ node: 'wire1', layer: bottom, action: 'travel', headers });
  // The router peels off only the layers below the network layer, so the IP header is on the outside when it reads it.
  for (let i = bottom; i > networkLayer; i--) up('router', i);
  steps.push({ node: 'router', layer: networkLayer, action: 'route', headers });
  for (let i = networkLayer + 1; i <= bottom; i++) down('router', i);
  steps.push({ node: 'wire2', layer: bottom, action: 'travel', headers });
  for (let i = bottom; i >= 0; i--) up('receiver', i);
  return steps;
}
