// Browser boundary double: delivery remains explicit, including callbacks after close.
export class FakeEventSource extends EventTarget {
  static instances: FakeEventSource[] = []
  closed = false
  constructor(public url: string) {
    super()
    FakeEventSource.instances.push(this)
  }
  close() {
    this.closed = true
  }
  message(type: string, value: unknown) {
    this.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(value) }))
  }
  fail() {
    this.dispatchEvent(new Event('error'))
  }
}
