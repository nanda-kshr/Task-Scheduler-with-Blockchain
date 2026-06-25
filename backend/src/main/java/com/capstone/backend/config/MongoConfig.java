package com.capstone.backend.config;

import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.AbstractMongoClientConfiguration;

@Configuration
public class MongoConfig extends AbstractMongoClientConfiguration {

    @Value("${MONGO_URI:mongodb://localhost:27017}")
    private String mongoUri;

    @Override
    protected String getDatabaseName() {
        return "javaCapstoneDB";
    }

    @Override
    public MongoClient mongoClient() {
        // Creates the MongoClient with the connection URI provided from system environment/properties
        return MongoClients.create(mongoUri);
    }
}
