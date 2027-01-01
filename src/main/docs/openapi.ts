import { NOTIFICATION_TYPES } from "../../domain/models/notification/notification-model";
import {
  day,
  decimal,
  flag,
  integer,
  listOf,
  object,
  oneOf,
  ref,
  role,
  Schema,
  schemas,
  text,
} from "./schemas";

type Method = "get" | "post" | "put" | "delete";

interface Endpoint {
  summary: string;
  body?: Schema;
  optionalBody?: boolean;
  query?: Record<string, Schema>;
  requiredQuery?: string[];
  response?: Schema;
  status?: number;
  errors?: number[];
  isPublic?: boolean;
}

type Operations = Partial<Record<Method, Endpoint>>;

const ERROR_DESCRIPTIONS: Record<number, string> = {
  400: "Dados inválidos",
  401: "Não autenticado",
  403: "Sem permissão",
  404: "Não encontrado",
  409: "Conflito com o estado atual",
  429: "Muitas tentativas",
};

const json = (schema: Schema): Schema => ({ "application/json": { schema } });

const pathParameters = (path: string): Schema[] =>
  [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({
    name,
    in: "path",
    required: true,
    schema: name === "id" ? integer : text,
  }));

const queryParameters = ({
  query = {},
  requiredQuery = [],
}: Endpoint): Schema[] =>
  Object.entries(query).map(([name, schema]) => ({
    name,
    in: "query",
    required: requiredQuery.includes(name),
    schema,
  }));

const toOperation = (tag: string, path: string, endpoint: Endpoint): Schema => {
  const parameters = [...pathParameters(path), ...queryParameters(endpoint)];
  const errors = [
    ...(endpoint.isPublic ? [] : [401, 403]),
    ...(endpoint.errors ?? []),
  ];
  const responses: Record<string, Schema> = {
    [endpoint.status ?? 200]: {
      description: "Sucesso",
      ...(endpoint.response ? { content: json(endpoint.response) } : {}),
    },
  };
  errors.forEach((status) => {
    responses[status] = {
      description: ERROR_DESCRIPTIONS[status],
      content: json(ref("Error")),
    };
  });

  return {
    tags: [tag],
    summary: endpoint.summary,
    ...(endpoint.isPublic ? { security: [] } : {}),
    ...(parameters.length ? { parameters } : {}),
    ...(endpoint.body
      ? {
          requestBody: {
            required: !endpoint.optionalBody,
            content: json(endpoint.body),
          },
        }
      : {}),
    responses,
  };
};

const period = { startDate: day, endDate: day };
const fleetFilters = { vehicleId: integer, deliverymanId: integer };
const newAccount = {
  name: text,
  email: text,
  password: text,
  passwordConfirmation: text,
};
const newAccountFields = Object.keys(newAccount);

const crud = (
  path: string,
  label: string,
  schema: string,
  options: {
    query?: Record<string, Schema>;
    errors?: number[];
    deleteErrors?: number[];
  } = {},
): Record<string, Operations> => {
  const errors = [400, ...(options.errors ?? [])];
  return {
    [path]: {
      get: {
        summary: `Lista ${label}`,
        query: options.query,
        response: listOf(ref(schema)),
      },
      post: {
        summary: `Cadastra ${label}`,
        body: ref(`${schema}Input`),
        errors,
      },
    },
    [`${path}/{id}`]: {
      put: {
        summary: `Atualiza ${label}`,
        body: ref(`${schema}Update`),
        errors,
      },
      delete: { summary: `Exclui ${label}`, errors: options.deleteErrors },
    },
  };
};

const groups: Record<string, Record<string, Operations>> = {
  Autenticação: {
    "/login": {
      post: {
        summary: "Autentica a conta e devolve os tokens",
        isPublic: true,
        body: object({ email: text, password: text }, ["email", "password"]),
        response: ref("Tokens"),
        errors: [400, 401, 429],
      },
    },
    "/refresh-token": {
      post: {
        summary: "Troca o refresh token por um novo par de tokens",
        isPublic: true,
        body: object({ refreshToken: text }, ["refreshToken"]),
        response: ref("Tokens"),
        errors: [400, 401, 429],
      },
    },
    "/logout": {
      post: { summary: "Revoga o refresh token da conta", status: 204 },
    },
    "/signup": {
      post: {
        summary: "Cria uma conta com papel user",
        body: object(newAccount, newAccountFields),
        errors: [400, 429],
      },
    },
  },
  Contas: {
    "/account": {
      get: {
        summary: "Lista as contas",
        query: { role, q: text },
        response: listOf(ref("Account")),
      },
    },
    "/account/staff": {
      post: {
        summary: "Cria uma conta com papel definido",
        body: object({ ...newAccount, role }, [...newAccountFields, "role"]),
        response: ref("Account"),
        errors: [400],
      },
    },
    "/account/{id}": {
      put: {
        summary: "Atualiza a conta, o papel ou a senha",
        body: object({ ...newAccount, role, active: flag }),
        errors: [400, 404],
      },
      delete: { summary: "Exclui a conta", errors: [404, 409] },
    },
  },
  Clientes: {
    "/register": {
      get: { summary: "Lista os cadastros de cliente com endereço" },
      post: {
        summary: "Cadastra cliente e endereço",
        body: ref("RegisterInput"),
        errors: [400, 409],
      },
    },
    "/register/name/{name}": {
      get: { summary: "Busca cadastros pelo nome do cliente" },
    },
    "/register/{id}": {
      get: { summary: "Detalha um cadastro" },
      put: {
        summary: "Atualiza cliente e endereço na mesma transação",
        body: ref("RegisterUpdate"),
        errors: [400, 409],
      },
      delete: { summary: "Exclui o cadastro", errors: [404, 409] },
    },
    "/client": {
      get: { summary: "Lista os clientes", response: listOf(ref("Client")) },
    },
    "/client/{id}": {
      get: { summary: "Detalha um cliente", response: ref("Client") },
      put: {
        summary: "Atualiza um cliente",
        body: ref("ClientUpdate"),
        errors: [400, 409],
      },
      delete: { summary: "Exclui um cliente", errors: [404, 409] },
    },
    "/address": {
      get: { summary: "Lista os endereços", response: listOf(ref("Address")) },
    },
    "/address/{id}": {
      put: {
        summary: "Atualiza um endereço",
        body: ref("AddressUpdate"),
        errors: [400],
      },
      delete: { summary: "Exclui um endereço", errors: [404, 409] },
    },
  },
  Pedidos: {
    "/orderDelivery": {
      get: { summary: "Lista os pedidos visíveis para a conta" },
      post: {
        summary: "Cria um pedido de entrega",
        body: ref("OrderInput"),
        errors: [400, 409],
      },
    },
    "/orderDelivery/ranking/deliveryman": {
      get: {
        summary: "Ranking de entregadores no período",
        query: {
          ...period,
          status: oneOf("all", "delivered", "finished"),
          page: integer,
          pageSize: integer,
        },
        requiredQuery: ["startDate", "endDate"],
        errors: [400],
      },
    },
    "/orderDelivery/{id}": {
      get: { summary: "Detalha um pedido", errors: [404] },
      post: {
        summary: "Cria um pedido de entrega (rota antiga, o id é ignorado)",
        body: ref("OrderInput"),
        errors: [400, 409],
      },
      put: {
        summary: "Atualiza o pedido ou o status",
        body: ref("OrderUpdate"),
        errors: [400, 404, 409],
      },
      delete: { summary: "Exclui um pedido", errors: [404, 409] },
    },
  },
  Painel: {
    "/dashboard/overview": {
      get: { summary: "Resumo da operação no período", query: period },
    },
    "/dashboard/performance": {
      get: { summary: "Desempenho das entregas no período", query: period },
    },
    "/dashboard/reports": {
      get: { summary: "Relatórios consolidados do período", query: period },
    },
    "/search": {
      get: { summary: "Busca global", query: { q: text } },
    },
  },
  Localidades: {
    ...crud("/city", "cidades", "City", {
      errors: [409],
      deleteErrors: [404, 409],
    }),
    ...crud("/neighborhood", "bairros", "Neighborhood"),
  },
  Entregadores: crud("/deliveryman", "entregadores", "Deliveryman", {
    errors: [404, 409],
  }),
  Frota: {
    ...crud("/vehicle", "veículos", "Vehicle", {
      errors: [409],
      deleteErrors: [409],
    }),
    ...crud("/oil-change-log", "trocas de óleo", "OilChange", {
      query: fleetFilters,
      errors: [404],
    }),
    ...crud("/fuel-refill", "abastecimentos", "FuelRefill", {
      query: fleetFilters,
      errors: [404],
    }),
    "/oil-change-config": {
      get: { summary: "Consulta o intervalo entre trocas de óleo" },
      put: {
        summary: "Define o intervalo entre trocas de óleo",
        body: object({ intervalKm: integer }, ["intervalKm"]),
        errors: [400],
      },
    },
  },
  Produtos: {
    "/product": {
      get: {
        summary: "Lista os produtos com filtros e paginação",
        query: {
          name: text,
          category: text,
          priceMin: decimal,
          priceMax: decimal,
          limit: integer,
          offset: integer,
        },
        response: object({
          items: listOf(ref("Product")),
          pagination: object({
            total: integer,
            limit: integer,
            offset: integer,
            hasMore: flag,
          }),
        }),
        errors: [400],
      },
      post: {
        summary: "Cadastra um produto",
        body: ref("ProductInput"),
        errors: [400],
      },
    },
    "/product/{id}": {
      get: { summary: "Detalha um produto", response: ref("Product") },
      put: {
        summary: "Atualiza um produto",
        body: ref("ProductUpdate"),
        errors: [400],
      },
      delete: { summary: "Exclui um produto", errors: [404, 409] },
    },
  },
  Chat: {
    "/chat/messages": {
      get: {
        summary: "Lista as mensagens das lojas visíveis para a conta",
        query: { unitStoreId: integer, limit: integer, offset: integer },
      },
      post: {
        summary: "Envia uma mensagem com texto ou imagem",
        body: ref("ChatMessageInput"),
        status: 201,
        errors: [400],
      },
    },
    "/chat/messages/{id}": {
      get: { summary: "Detalha uma mensagem", errors: [400, 404] },
      put: {
        summary: "Edita o texto de uma mensagem",
        body: object({ text }, ["text"]),
        errors: [400, 404],
      },
      delete: { summary: "Exclui uma mensagem", errors: [400, 404] },
    },
    "/chat/search": {
      get: {
        summary: "Busca mensagens",
        query: {
          q: text,
          unitStoreId: integer,
          senderId: integer,
          dateFrom: day,
          dateTo: day,
          hasImage: flag,
          hasText: flag,
          limit: integer,
          offset: integer,
        },
      },
    },
    "/chat/statistics": { get: { summary: "Estatísticas do chat" } },
  },
  Notificações: {
    "/notifications": {
      get: {
        summary: "Lista as notificações da conta",
        query: { cursor: text, limit: integer, unreadOnly: flag },
      },
    },
    "/notifications/unread-count": {
      get: {
        summary: "Conta as notificações não lidas",
        response: object({ unreadCount: integer }),
      },
    },
    "/notifications/read-all": {
      put: {
        summary: "Marca todas como lidas, ou só as de um tipo",
        body: object({ type: oneOf(...NOTIFICATION_TYPES) }),
        optionalBody: true,
        response: object({ updated: integer }),
        errors: [400],
      },
    },
    "/notifications/{id}/read": {
      put: { summary: "Marca uma notificação como lida", errors: [400, 404] },
    },
    "/notifications/{id}": {
      delete: {
        summary: "Exclui uma notificação",
        status: 204,
        errors: [400, 404],
      },
    },
    "/notifications/broadcast": {
      post: {
        summary: "Envia um aviso para as contas",
        body: object(
          {
            title: text,
            body: text,
            roles: listOf(role),
            unitStoreId: integer,
          },
          ["title", "body"],
        ),
        response: object({ recipients: integer }),
        errors: [400],
      },
    },
  },
};

const paths: Record<string, Record<string, Schema>> = {};
Object.entries(groups).forEach(([tag, endpoints]) => {
  Object.entries(endpoints).forEach(([path, operations]) => {
    paths[path] = Object.fromEntries(
      Object.entries(operations).map(([method, endpoint]) => [
        method,
        toOperation(tag, path, endpoint),
      ]),
    );
  });
});

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "FastOne API",
    version: "1.2.0",
    description:
      "API REST de gestão de entregas: pedidos, clientes, entregadores, frota, chat e relatórios. As rotas exigem o header x-access-token, com o accessToken devolvido por POST /login.",
  },
  servers: [{ url: "/api" }],
  tags: Object.keys(groups).map((name) => ({ name })),
  security: [{ accessToken: [] }],
  paths,
  components: {
    securitySchemes: {
      accessToken: { type: "apiKey", in: "header", name: "x-access-token" },
    },
    schemas,
  },
};
