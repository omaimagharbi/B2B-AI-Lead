export class PayError extends Error {
  constructor(message, status = 400) { super(message); this.name = 'PayError'; this.status = status; }
}
