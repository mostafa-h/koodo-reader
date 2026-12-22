// ebuck readeer: some books bring their own dark-mode styles, which follow
// the device. The reading theme decides the colours here, so those rules are
// read as they would be on a device in light mode.
const QUERY = /\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi

export const withoutDeviceTheme = query =>
    query.replace(QUERY, (_, scheme) =>
        scheme.toLowerCase() === 'dark' ? '(max-width: 0px)' : '(min-width: 0px)')

const fixMedia = media => {
    if (!media) return
    const fixed = withoutDeviceTheme(media.mediaText)
    if (fixed !== media.mediaText) media.mediaText = fixed
}

const fixRules = owner => {
    let rules
    // a stylesheet from another origin cannot be read
    try { rules = owner.cssRules } catch { return }
    for (const rule of rules ?? []) {
        fixMedia(rule.media)
        if (rule.styleSheet) fixRules(rule.styleSheet)
        else if (rule.cssRules?.length) fixRules(rule)
    }
}

export const ignoreDeviceTheme = doc => {
    for (const sheet of doc.styleSheets) {
        fixMedia(sheet.media)
        fixRules(sheet)
    }
    for (const el of doc.querySelectorAll('source[media]'))
        el.setAttribute('media', withoutDeviceTheme(el.getAttribute('media')))
}
