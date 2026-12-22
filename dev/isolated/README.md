# Modelibr em Docker para desenvolvimento

Use Docker com Compose v2, Bash e OpenSSL. Execute na raiz do checkout.

```bash
./dev/isolated/stack up --build --wait
./dev/isolated/stack ps
```

A interface e a API usam HTTPS em `127.0.0.1:3310`. O WebDAV está disponível no caminho `/modelibr` nesse mesmo endereço e via HTTP em `127.0.0.1:3380/modelibr`. Os comandos abaixo usam o certificado autoassinado gerado pelo Nginx para testar a API com validação TLS.

```bash
cert=$(mktemp)
./dev/isolated/stack exec -T nginx cat /etc/nginx/certs/selfsigned.crt > "$cert"
curl --cacert "$cert" -fsS https://127.0.0.1:3310/api/health
curl --cacert "$cert" -fsS 'https://127.0.0.1:3310/api/models?page=1&pageSize=10'
rm "$cert"
```

`./dev/isolated/stack logs -f webapi asset-processor` acompanha a API e o processador. `./dev/isolated/stack down` encerra os containers e preserva os volumes. Após editar ou atualizar o código, use novamente `up --build --wait` para reconstruir as imagens.

## Isolamento e manutenção

- O projeto Compose `modelibr-art-dev` tem rede, containers, imagens de build e volumes próprios. PostgreSQL, API, frontend e processador se comunicam pela rede do projeto. Apenas o Nginx publica portas no host.
- Os volumes armazenam banco, uploads, miniaturas, backups, restauração, Blender e certificados. A primeira execução gera as credenciais do banco e do processador em `dev/isolated/.env.local`, ignorado pelo Git. Preserve esse arquivo junto dos volumes. O Compose usa esse arquivo local explicitamente, sem carregar o `.env` da raiz nem montar diretórios de dados do host.
- A build usa os lockfiles npm, os projetos .NET, as configurações Nginx e o código deste checkout. As exclusões do contexto mantêm arquivos de ambiente, dependências do host e dados de execução fora das imagens. O SDK .NET vem da distribuição oficial e tem SHA-512 fixo. Onde houver proxy TLS, `CODEX_PROXY_CERT` pode apontar para o certificado da CA, entregue como segredo do BuildKit.
- O [Compose original](../../docker-compose.yml), seus Dockerfiles, o código da aplicação e as migrações permanecem na árvore original. Ao trazer uma atualização do repositório de origem, compare mudanças nas versões de runtime, na configuração do Compose original e nos Dockerfiles com esta configuração antes de reconstruir. O mecanismo existente de backup pré-migração usa as ferramentas PostgreSQL 16 incluídas na imagem da API.
- A loja hospedada fica sem configuração nesta stack local. O [exemplo do repositório](../../.env.example) descreve como a integração existente é configurada.

Durante a validação, o processador gerou uma miniatura animada e extraiu metadados. O serviço de registro de eventos do processador retornou 401 porque seu cliente existente envia esses eventos sem a chave exigida pela API. A configuração mantém a chave local habilitada. [Cliente de eventos](../../src/asset-processor/jobEventService.js) · [Endpoint](../../src/WebApi/Endpoints/ThumbnailJobEndpoints.cs)

## Arquitetura existente

O [guia do repositório](../../AGENTS.md) define PostgreSQL como referência, exige comportamento local-first e orienta o uso dos testes por camada. O backend usa Minimal APIs ASP.NET em [WebApi](../../src/WebApi), handlers de comandos e consultas em [Application](../../src/Application), entidades em [Domain](../../src/Domain) e persistência EF Core/Npgsql em [Infrastructure](../../src/Infrastructure). Os repositórios participam da unidade de trabalho e os eventos de domínio são despachados após a gravação. O frontend React/Vite usa React Query para estado do servidor e Zustand para estado de interface. O [processador Node.js](../../src/asset-processor) recebe notificações SignalR, busca trabalhos pendentes e gera miniaturas, prévias e metadados.

| Área | Mecanismo atual |
| --- | --- |
| Projetos | O agregado `Project` reúne modelos, sprites, conjuntos de texturas, sons, scripts e mapas de ambiente. Também guarda descrição, notas, referências conceituais, perfil técnico e orçamentos de fidelidade. Cenas podem se vincular ao projeto. [Entidade](../../src/Domain/Models/Project.cs) · [API](../../src/WebApi/Endpoints/ProjectEndpoints.cs) |
| Modelos | `Model` identifica o item de biblioteca e sua versão ativa. O upload inicial cria a primeira versão e aciona o processamento. Categorias, tags e vínculos com projetos organizam os modelos. [Entidade](../../src/Domain/Models/Model.cs) · [Fluxo de upload](../../src/Application/Models/AddModelCommandHandler.cs) |
| Sprites | `Sprite` aponta para um arquivo e registra tipo, categoria e miniatura. O domínio distingue imagens estáticas e formatos animados como sheets e GIFs. O sprite tem vínculo com projetos e fluxo de lixeira, sem o histórico numerado de `ModelVersion`. [Entidade](../../src/Domain/Models/Sprite.cs) · [Tipos](../../src/Domain/ValueObjects/SpriteType.cs) · [API](../../src/WebApi/Endpoints/SpriteEndpoints.cs) |
| Arquivos | O banco registra nome, tipo, caminho, tamanho e hash SHA-256. Os bytes ficam no armazenamento local endereçado por hash, com download e prévias pela API e acesso via WebDAV. Recursos externos de glTF mantêm caminhos relativos ao arquivo principal. [Entidade](../../src/Domain/Models/File.cs) · [Armazenamento](../../src/Infrastructure/Storage/HashBasedFileStorage.cs) · [API](../../src/WebApi/Endpoints/FilesEndpoints.cs) |
| Animações | O processador extrai quantidade e nomes de clipes e número de ossos do modelo, persistidos por versão e exibidos como metadados técnicos. A classificação de sprites animados pertence ao domínio de sprites. [Extração](../../src/asset-processor/puppeteerRenderer.js) · [Metadados](../../src/Domain/Models/ModelVersion.cs) · [Interface](../../src/frontend/src/features/model-viewer/components/ModelInfo.tsx) |
| Versionamento | O modelo mantém um conjunto de versões numeradas, com seleção de versão ativa, descrição e arquivos por versão. Miniaturas e mapeamentos de texturas também são associados à versão. Modelos e versões podem ir para a lixeira. [Entidade](../../src/Domain/Models/ModelVersion.cs) · [API de versões](../../src/WebApi/Endpoints/ModelVersionEndpoints.cs) · [Guia](../../docs/docs/features/models.md) |
