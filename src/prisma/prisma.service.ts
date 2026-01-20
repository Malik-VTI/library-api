import { INestApplication, Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
import { buildPostgresDbInfoFromEnv, DynatraceApi, dynatraceIsActive } from '../dynatrace/dynatrace.sdk';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  private readonly dtDbInfo = buildPostgresDbInfoFromEnv();

  constructor() {
    super({
      log: [{ emit: 'event', level: 'query' }],
    });
  }

  async onModuleInit() {
    // Emit SQL statements to Dynatrace via OneAgent SDK.
    //
    // Note: Prisma "query" events are emitted *after* the DB call finished (they include duration),
    // so we can reliably attach the statement text, but the SDK tracer timing won't match the exact
    // DB duration. If you need exact DB span timing, we can discuss alternative approaches.
    // Prisma typings for $on() don't expose the "query" event in older versions,
    // but it is supported at runtime when log level "query" is enabled.
    // We type the callback explicitly to access query + params.
    (this as PrismaClient).$on('query' as any, (e: Prisma.QueryEvent) => {
      if (!this.dtDbInfo) return;
      if (!dynatraceIsActive()) return;

      // e.query contains the SQL statement; e.params is a JSON string of bind values.
      // To expose bind values to Dynatrace, we append them as a SQL comment so they
      // become part of the recorded statement.
      const statementWithParams =
        e.params && e.params !== '[]'
          ? `${e.query} /* params: ${e.params} */`
          : e.query;
      const tracer = DynatraceApi.traceSQLDatabaseRequest(this.dtDbInfo, {
        statement: statementWithParams,
      });

      tracer.start(() => undefined);
      tracer.end();
    });

    await this.$connect();
  }

  async enableShutdownHooks(app: INestApplication) {
    this.$on('beforeExit', async () => {
      await app.close();
    });
  }
}