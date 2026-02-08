import { Game_Scene } from "./scenes/Game_Scene.js";
import { Cave_Scene } from "./scenes/Cave_Scene.js";
import { Town_Scene } from "./scenes/Town_Scene.js";



const app = new Phaser.Game({
    type: Phaser.CANVAS,
    pixelArt: false,
    dom: {
        createContainer: true
    },
    scale: {
        parent: 'app-container',
        width: 1200,
        height: 750,
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    backgroundColor: '#000000'

});

app.scene.add('game-scene',Game_Scene);
app.scene.add('cave-scene',Cave_Scene);
app.scene.add('town-scene',Town_Scene);

app.scene.start('game-scene');
