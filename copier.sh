#!/bin/zsh
# Reprend le cerveau 3D, les icônes et les polices de l'app Mac. À relancer après une retouche du cerveau.
cd "${0:h}" && mkdir -p js vendor/post vendor/shaders polices
cp ../interface/js/{cerveau,formes,icones}.js js/
cp ../interface/vendor/{LICENSE-three,three.core.min.js,three.module.min.js} vendor/
cp ../interface/vendor/post/*.js vendor/post/ && cp ../interface/vendor/shaders/*.js vendor/shaders/
cp ../interface/polices/{inter,instrument,jetbrains-400}.woff2 polices/
