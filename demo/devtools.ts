import { TanStackDevtoolsCore } from '@tanstack/devtools'

new TanStackDevtoolsCore({
  config: {
    hideInAutomation: true,
    // The inspector of OpenUI is at the bottom right.
    triggerMode: 'fixed',
    position: 'bottom-left',
  },
}).mount(document.body.appendChild(document.createElement('div')))
