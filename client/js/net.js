export class Net {
  constructor(onMessage) {
    this.onMessage = onMessage;
    this.ws = null;
    this.opening = false;
  }

  connect() {
    if (this.ws && this.ws.readyState <= 1) return Promise.resolve();
    this.opening = true;
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}`);
      this.ws = ws;
      ws.onopen = () => { this.opening = false; resolve(); };
      ws.onerror = (e) => { this.opening = false; reject(e); };
      ws.onclose = () => { this.ws = null; };
      ws.onmessage = (ev) => {
        try { this.onMessage(JSON.parse(ev.data)); } catch {}
      };
    });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }
}
