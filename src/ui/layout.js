export function getLeftPanelLayout(scene, options = {}) {
    const {
        statusWidth = 320,
        statusHeight = 150,
        messageWidth = 360,
        messageHeight = 140,
        shopWidth = 420,
        shopHeight = 260,
        leftInset = 10,
        topInset = 20,
        bottomInset = 20,
        uiPadding = 16
    } = options;

    const leftEdge = leftInset;
    const statusX = leftEdge + statusWidth / 2;
    const statusY = statusHeight / 2 + uiPadding + topInset;
    const messageX = leftEdge + messageWidth / 2;
    const messageY = scene.scale.height - (messageHeight / 2) - uiPadding - bottomInset;
    const shopX = leftEdge + shopWidth / 2;
    const shopY = (statusY + messageY) / 2;

    return {
        status: { x: statusX, y: statusY, width: statusWidth, height: statusHeight },
        message: { x: messageX, y: messageY, width: messageWidth, height: messageHeight },
        shop: { x: shopX, y: shopY, width: shopWidth, height: shopHeight }
    };
}
