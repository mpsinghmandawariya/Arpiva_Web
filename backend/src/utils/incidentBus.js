import { EventEmitter } from 'node:events';

const incidentEmitter = new EventEmitter();
incidentEmitter.setMaxListeners(200);

export function publishIncidentEvent(eventName, payload) {
  incidentEmitter.emit('incident_event', {
    event: eventName,
    payload,
    timestamp: new Date().toISOString(),
  });
}

export function subscribeIncidentsStream(req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  res.write(`event: connected\ndata: ${JSON.stringify({ status: 'live', connectedAt: new Date().toISOString() })}\n\n`);

  const onEvent = (evt) => {
    try {
      res.write(`event: ${evt.event}\ndata: ${JSON.stringify(evt.payload)}\n\n`);
    } catch {
      // client closed
    }
  };

  incidentEmitter.on('incident_event', onEvent);
  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    incidentEmitter.off('incident_event', onEvent);
  });
}
