# Changelog

## [1.8.2](https://github.com/majimtor/delfos/compare/v1.8.1...v1.8.2) (2026-12-26)


### Bug Fixes

* **web:** remove the empty screen below the footer of every page ([#148](https://github.com/majimtor/delfos/issues/148)) ([ee3b56e](https://github.com/majimtor/delfos/commit/ee3b56e7b107081de2dc5ed0d7233e67267c95cb))

## [1.8.1](https://github.com/majimtor/delfos/compare/v1.8.0...v1.8.1) (2026-12-08)


### Bug Fixes

* **web:** announce confirmations and name the main region for screen readers ([#131](https://github.com/majimtor/delfos/issues/131)) ([f45f91d](https://github.com/majimtor/delfos/commit/f45f91d041ef36f8898502000c40442016c7c4b2))
* **web:** announce without the region's name and once the focus settles ([#135](https://github.com/majimtor/delfos/issues/135)) ([b508685](https://github.com/majimtor/delfos/commit/b508685b3098f0c2fc3305abc8d3bfafd738007b))
* **web:** move the focus to what an action changed ([#132](https://github.com/majimtor/delfos/issues/132)) ([e1218b9](https://github.com/majimtor/delfos/commit/e1218b9ad9890a294bd60763251bdd499746be2b))
* **web:** name the actions and tables for screen readers, title the error states ([#128](https://github.com/majimtor/delfos/issues/128)) ([d54521e](https://github.com/majimtor/delfos/commit/d54521e97c7f100c954bddaf2c68f69f2047901f))
* **web:** name the pages while they load and keep the focus on pending buttons ([#136](https://github.com/majimtor/delfos/issues/136)) ([e914488](https://github.com/majimtor/delfos/commit/e91448844aa73a8bcbfc038fdd986e8336cfacbe))
* **web:** report form errors once, summed up and with the focus on them ([#133](https://github.com/majimtor/delfos/issues/133)) ([3a839e6](https://github.com/majimtor/delfos/commit/3a839e6ae7e6f43614009ed43bd68363b8d16915))

## [1.8.0](https://github.com/majimtor/delfos/compare/v1.7.0...v1.8.0) (2026-11-26)


### Features

* **deploy:** compose for an operator with TLS, one origin and a first administrator from the environment ([#122](https://github.com/majimtor/delfos/issues/122)) ([d46f295](https://github.com/majimtor/delfos/commit/d46f29575a81302730f15efa5de207ff5bfed4c2))
* **deploy:** publish a web image served by Caddy and tag both images with the version on release ([#120](https://github.com/majimtor/delfos/issues/120)) ([8252a82](https://github.com/majimtor/delfos/commit/8252a82584657c40909debf4e67482e83529574a))

## [1.7.0](https://github.com/majimtor/delfos/compare/v1.6.2...v1.7.0) (2026-11-26)


### Features

* **api:** give the workbook export a bold frozen header, column widths and date cells ([#111](https://github.com/majimtor/delfos/issues/111)) ([6918c73](https://github.com/majimtor/delfos/commit/6918c739db491ea21eb71a570094c3cb36b892df))

## [1.6.2](https://github.com/majimtor/delfos/compare/v1.6.1...v1.6.2) (2026-11-23)


### Bug Fixes

* **web:** ask Typography for the secondary colour in the form it applies ([#104](https://github.com/majimtor/delfos/issues/104)) ([bff2cfb](https://github.com/majimtor/delfos/commit/bff2cfb545c8998f074bfe4d0146c6c1c016f0ae))
* **web:** keep the editor's fields apart and inside the card on phones ([#105](https://github.com/majimtor/delfos/issues/105)) ([6444b6d](https://github.com/majimtor/delfos/commit/6444b6dfa72a447a960f59eb8f87983f94bb1a0c))

## [1.6.1](https://github.com/majimtor/delfos/compare/v1.6.0...v1.6.1) (2026-11-23)


### Bug Fixes

* **web:** theme the link back to the surveys and punctuate the draft note ([#101](https://github.com/majimtor/delfos/issues/101)) ([04ab8f5](https://github.com/majimtor/delfos/commit/04ab8f5554b0f4d69d740ea769d3767f5509267f))

## [1.6.0](https://github.com/majimtor/delfos/compare/v1.5.0...v1.6.0) (2026-11-23)


### Features

* **web:** draw the results as charts and load the manager's pages on demand ([#100](https://github.com/majimtor/delfos/issues/100)) ([3f8d19d](https://github.com/majimtor/delfos/commit/3f8d19d49130eb582176303fe6ae0e80bd6b49ab))


### Bug Fixes

* **web:** serve a favicon.ico and refresh the README pictures ([#98](https://github.com/majimtor/delfos/issues/98)) ([c954543](https://github.com/majimtor/delfos/commit/c954543ef9640a1a171302e5dae2930a0c139f15))

## [1.5.0](https://github.com/majimtor/delfos/compare/v1.4.0...v1.5.0) (2026-11-22)


### Features

* **mobile:** adopt the design tokens with IBM Plex Sans and the page colours ([#95](https://github.com/majimtor/delfos/issues/95)) ([6c1ad99](https://github.com/majimtor/delfos/commit/6c1ad994bfe5c4daa4b0763dccc7572b5b2ec3cc))
* **mobile:** give the screens the mark, the cards, the shares and the segmented scale ([#96](https://github.com/majimtor/delfos/issues/96)) ([ae77795](https://github.com/majimtor/delfos/commit/ae77795b7591a1310bad04ebb97b419f423d8a1a))

## [1.4.0](https://github.com/majimtor/delfos/compare/v1.3.0...v1.4.0) (2026-11-22)


### Features

* **web:** adopt the visual identity tokens with a dark colour scheme ([#87](https://github.com/majimtor/delfos/issues/87)) ([a7b36a7](https://github.com/majimtor/delfos/commit/a7b36a7fd32ceb047ed4fb19a4edee051e9cf325))
* **web:** fit the manager's pages to a phone and tidy their shell ([#93](https://github.com/majimtor/delfos/issues/93)) ([1395953](https://github.com/majimtor/delfos/commit/13959539c3d97ef26573ccf403e80c31fccc77d0))
* **web:** give the landing page its traits and every page a footer ([#88](https://github.com/majimtor/delfos/issues/88)) ([261b363](https://github.com/majimtor/delfos/commit/261b3631be033c223873cad3984cfa5ec421da54))


### Bug Fixes

* **web:** open and close the notch of outlined fields at once for Safari ([#92](https://github.com/majimtor/delfos/issues/92)) ([bdb3e9e](https://github.com/majimtor/delfos/commit/bdb3e9ed4575bc88ebfa9d87c144da7e25db23dc))

## [1.3.0](https://github.com/majimtor/delfos/compare/v1.2.0...v1.3.0) (2026-11-19)


### Features

* **deploy:** add the measurement script of the quarterly check ([#71](https://github.com/majimtor/delfos/issues/71)) ([03b6fd8](https://github.com/majimtor/delfos/commit/03b6fd892f1c6a6ce2d56dc25186b9a0c0e84b10))

## [1.2.0](https://github.com/majimtor/delfos/compare/v1.1.0...v1.2.0) (2026-11-17)


### Features

* **web:** send security headers and a content security policy from the Worker ([#65](https://github.com/majimtor/delfos/issues/65)) ([f7eed8d](https://github.com/majimtor/delfos/commit/f7eed8d06f7649e8185d7160a25c3080e054d71f))

## [1.1.0](https://github.com/majimtor/delfos/compare/v1.0.0...v1.1.0) (2026-11-17)


### Features

* **mobile:** show a wait screen while the API wakes up ([#50](https://github.com/majimtor/delfos/issues/50)) ([98a0ad1](https://github.com/majimtor/delfos/commit/98a0ad12530f75ce00e082cf0490b5c6d75e54db))
* **web:** keep the API awake from a cron trigger of the Worker ([#55](https://github.com/majimtor/delfos/issues/55)) ([6389eb8](https://github.com/majimtor/delfos/commit/6389eb844c3f7b15d85665788184c5d89cc5eaae))


### Bug Fixes

* **web:** set the document language before the application runs ([#53](https://github.com/majimtor/delfos/issues/53)) ([da38971](https://github.com/majimtor/delfos/commit/da38971754dbafc3483231575551c89507896580))

## [1.0.0](https://github.com/majimtor/delfos/compare/v0.1.0...v1.0.0) (2026-11-14)


### Features

* **api:** add invited mode with single-use invitations ([#35](https://github.com/majimtor/delfos/issues/35)) ([e79eac0](https://github.com/majimtor/delfos/commit/e79eac0b505456911269be9c29acc7151e45c7ed))
* **api:** export the responses of a version as a workbook ([#39](https://github.com/majimtor/delfos/issues/39)) ([c3e79c5](https://github.com/majimtor/delfos/commit/c3e79c5f7662e033bfd551f20a165453b9c591ea))
* **api:** stream the results of a survey as server-sent events ([#40](https://github.com/majimtor/delfos/issues/40)) ([a6b5aa8](https://github.com/majimtor/delfos/commit/a6b5aa8bab991b38b15f8d9be0e7fcadb3997680))
* let administrators create, list and disable accounts ([#38](https://github.com/majimtor/delfos/issues/38)) ([dbac835](https://github.com/majimtor/delfos/commit/dbac835d5d399390247e234721d144d9769d5188))
* **mobile:** add the Compose Multiplatform client that answers a survey with the rules evaluated on the device ([#44](https://github.com/majimtor/delfos/issues/44)) ([90fc472](https://github.com/majimtor/delfos/commit/90fc472be9e0d88fda7a65aca7f3ab9ea5e5cc97))
* **mobile:** add the iOS application project, build it in CI and close the fourth slice ([#47](https://github.com/majimtor/delfos/issues/47)) ([1c305f8](https://github.com/majimtor/delfos/commit/1c305f86712e0c79fc45b2fd354393dc4a607cae))
* **mobile:** log in with a bearer session kept in the keystore or keychain, list the surveys and show the results ([#45](https://github.com/majimtor/delfos/issues/45)) ([66365ea](https://github.com/majimtor/delfos/commit/66365ea5540d0eb723d7ec7ad23724f85c1fa67b))
* **web:** follow the results through server-sent events with polling as the fallback ([#41](https://github.com/majimtor/delfos/issues/41)) ([e389559](https://github.com/majimtor/delfos/commit/e389559fdd4743581078fb1e95b25173f5345a20))
* **web:** make the web installable and close the third slice with the known issues ([#42](https://github.com/majimtor/delfos/issues/42)) ([4a52d02](https://github.com/majimtor/delfos/commit/4a52d027e5e832ce190824fd96ec4ec91cff2411))
* **web:** manage invitations and answer an invited survey from its link ([#37](https://github.com/majimtor/delfos/issues/37)) ([d0a7341](https://github.com/majimtor/delfos/commit/d0a734190b6a0734b99236653097aafee86052f1))

## 0.1.0 (2026-11-13)


### Features

* **api:** add manager sessions with cookie and bearer transports ([#6](https://github.com/majimtor/delfos/issues/6)) ([eb42ffc](https://github.com/majimtor/delfos/commit/eb42ffcbbebbbc36379126c75c97f231098b9fff))
* **api:** add rate limiting and a request body size limit ([#11](https://github.com/majimtor/delfos/issues/11)) ([2a72c93](https://github.com/majimtor/delfos/commit/2a72c93be5e69001ba17526d476f1a0048291a9c))
* **api:** add results, comparable results and raw listings ([#9](https://github.com/majimtor/delfos/issues/9)) ([b7269d3](https://github.com/majimtor/delfos/commit/b7269d358684a37e0c4e815c45f3f73871e7dfb2))
* **api:** add the demo reset operation with the keep-alive and reset workflows ([#18](https://github.com/majimtor/delfos/issues/18)) ([b6f1996](https://github.com/majimtor/delfos/commit/b6f1996d5e60f94873cf2fa82e919b8160dc153c))
* **api:** add the demo seed ([#10](https://github.com/majimtor/delfos/issues/10)) ([c14e301](https://github.com/majimtor/delfos/commit/c14e301732b77f41e9e801f5ec18d44d54f223c6))
* **api:** add the initial schema, entities and repositories ([#5](https://github.com/majimtor/delfos/issues/5)) ([c9aa44b](https://github.com/majimtor/delfos/commit/c9aa44ba6a8be5345d281699265b412ff9496d59))
* **api:** add the public operations to read, evaluate and answer a survey ([#8](https://github.com/majimtor/delfos/issues/8)) ([c754a2a](https://github.com/majimtor/delfos/commit/c754a2aef43339c667e85aaf8c41728a05a39a31))
* **api:** add the Spring Boot skeleton generated from the contract ([#4](https://github.com/majimtor/delfos/issues/4)) ([bb479a6](https://github.com/majimtor/delfos/commit/bb479a642a9ed22a3c2f40692022de1b9e91bd41))
* **api:** add the survey aggregate with versions and drafts ([#7](https://github.com/majimtor/delfos/issues/7)) ([bad8bb1](https://github.com/majimtor/delfos/commit/bad8bb195dbd03da7e1de1669995f4044771dc89))
* **api:** export the responses of a version as CSV ([#27](https://github.com/majimtor/delfos/issues/27)) ([e6bcc1d](https://github.com/majimtor/delfos/commit/e6bcc1d97a124595506e746f2c6f0ac39d0fc3fe))
* **contract:** add the API contract and conformance suite for the first slice ([#2](https://github.com/majimtor/delfos/issues/2)) ([005811c](https://github.com/majimtor/delfos/commit/005811c028d092de50a664f9ab125d8646a52cfb))
* **seed:** add the English sample surveys and run the demo path in Spanish ([#22](https://github.com/majimtor/delfos/issues/22)) ([c5f4687](https://github.com/majimtor/delfos/commit/c5f46874bb39ac3d97c85164da83cf201c3e0183))
* **shared:** add the rules evaluator and definition validator ([#3](https://github.com/majimtor/delfos/issues/3)) ([5fdccdc](https://github.com/majimtor/delfos/commit/5fdccdc31ee9e24ca6251a5dec1817575a5abaa7))
* **web:** add the manager login and the survey list ([#15](https://github.com/majimtor/delfos/issues/15)) ([07a9e2e](https://github.com/majimtor/delfos/commit/07a9e2e5dfda756282a17dcdd4f4993db46ffa85))
* **web:** add the public answer page with server-side evaluation ([#14](https://github.com/majimtor/delfos/issues/14)) ([e3cb061](https://github.com/majimtor/delfos/commit/e3cb061c25117731122b6e6dcd82978bfd0d5b34))
* **web:** add the results page with polling ([#16](https://github.com/majimtor/delfos/issues/16)) ([e177a8d](https://github.com/majimtor/delfos/commit/e177a8d86ff606d931d022249ad3a7b2ed5815e8))
* **web:** add the survey editor for questions and options with inline validation ([#28](https://github.com/majimtor/delfos/issues/28)) ([7211492](https://github.com/majimtor/delfos/commit/7211492fe55d11c6b0bf1d48f77c0a41021a80af))
* **web:** add the web client scaffold with the wait screen and two languages ([#13](https://github.com/majimtor/delfos/issues/13)) ([bb3f0f0](https://github.com/majimtor/delfos/commit/bb3f0f017a514685bedf8842e21d8873b0e0db8f))
* **web:** audit the accessibility of the public pages and fix what it found ([#24](https://github.com/majimtor/delfos/issues/24)) ([1ebfea8](https://github.com/majimtor/delfos/commit/1ebfea8f9fbbea0589c3d4f522aa9eafc1b4fd54))
* **web:** edit the visibility rules of a draft with inline validation ([#29](https://github.com/majimtor/delfos/issues/29)) ([3aa506c](https://github.com/majimtor/delfos/commit/3aa506ca1f18a69300c4ca99bb8a357f0c950ae6))
* **web:** publish a new version of a survey and edit its title and description ([#30](https://github.com/majimtor/delfos/issues/30)) ([f9e7a21](https://github.com/majimtor/delfos/commit/f9e7a216d75c68475cd74a6bff29cbe1c82d6b51))


### Bug Fixes

* **api:** keep one rate-limit window per kind of operation and tell the real wake-up time ([#19](https://github.com/majimtor/delfos/issues/19)) ([2a108c8](https://github.com/majimtor/delfos/commit/2a108c8351ccc67dc6bcfd8301a820ca67f757bc))
* **api:** serialize the mutations of a survey and answer conflicts as 409 ([#20](https://github.com/majimtor/delfos/issues/20)) ([f9bd7ca](https://github.com/majimtor/delfos/commit/f9bd7ca2435ae43b79913eae50fae6660d16aeea))
* **web:** keep the results ETag with the data of its query ([#23](https://github.com/majimtor/delfos/issues/23)) ([2386b93](https://github.com/majimtor/delfos/commit/2386b93dd52b1b0d370a01a342b6da80971d6279))
