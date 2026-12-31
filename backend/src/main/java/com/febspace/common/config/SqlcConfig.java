package com.febspace.common.config;

import com.febspace.db.LedgerTransactionsQueries;
import com.febspace.db.OrdersQueries;
import com.febspace.db.PaymentsQueries;
import com.febspace.db.ProductsQueries;
import com.febspace.db.UsersQueries;
import com.febspace.db.AdminQueries;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import javax.sql.DataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.datasource.DataSourceUtils;

@Configuration
public class SqlcConfig {

    @Bean
    public Connection transactionAwareConnection(DataSource dataSource) {
        return (Connection) Proxy.newProxyInstance(
                Connection.class.getClassLoader(),
                new Class<?>[] { Connection.class },
                (proxy, method, args) -> {
                    Connection conn = DataSourceUtils.getConnection(dataSource);
                    try {
                        return method.invoke(conn, args);
                    } finally {
                        DataSourceUtils.releaseConnection(conn, dataSource);
                    }
                });
    }

    @Bean
    public AdminQueries adminQueries(Connection transactionAwareConnection) {
        return new AdminQueries(transactionAwareConnection);
    }

    @Bean
    public UsersQueries usersQueries(Connection transactionAwareConnection) {
        return new UsersQueries(transactionAwareConnection);
    }

    @Bean
    public ProductsQueries productsQueries(Connection transactionAwareConnection) {
        return new ProductsQueries(transactionAwareConnection);
    }

    @Bean
    public OrdersQueries ordersQueries(Connection transactionAwareConnection) {
        return new OrdersQueries(transactionAwareConnection);
    }

    @Bean
    public PaymentsQueries paymentsQueries(Connection transactionAwareConnection) {
        return new PaymentsQueries(transactionAwareConnection);
    }

    @Bean
    public LedgerTransactionsQueries ledgerTransactionsQueries(Connection transactionAwareConnection) {
        return new LedgerTransactionsQueries(transactionAwareConnection);
    }
}
