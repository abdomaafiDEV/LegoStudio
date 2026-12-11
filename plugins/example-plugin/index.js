export default {
  id: 'lego-studio.example',
  activate(context) {
    context.registerCommand('example.describe', () => ({ status: 'ready', message: 'Example plugin active' }))
  },
  deactivate() {}
}
